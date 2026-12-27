-- Additive evidence storage. Apply on a rehearsal branch before production.
CREATE SCHEMA IF NOT EXISTS download_evidence;
REVOKE ALL ON SCHEMA download_evidence FROM PUBLIC;
CREATE TABLE IF NOT EXISTS download_evidence.tickets (
  id uuid PRIMARY KEY,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  order_id text NOT NULL,
  order_number text NOT NULL,
  order_item_id text,
  file_id text NOT NULL,
  file_name text NOT NULL,
  context jsonb NOT NULL CHECK (jsonb_typeof(context)='object' AND octet_length(context::text)<=16000)
);
CREATE INDEX IF NOT EXISTS download_evidence_order_number ON download_evidence.tickets(order_number,issued_at DESC);
CREATE TABLE IF NOT EXISTS download_evidence.events (
  request_id uuid NOT NULL,
  phase text NOT NULL CHECK (phase IN ('started','finished')),
  ticket_id uuid NOT NULL REFERENCES download_evidence.tickets(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  detail jsonb NOT NULL CHECK (jsonb_typeof(detail)='object' AND octet_length(detail::text)<=3000),
  PRIMARY KEY (request_id,phase)
);
CREATE INDEX IF NOT EXISTS download_evidence_ticket ON download_evidence.events(ticket_id,recorded_at);
CREATE OR REPLACE FUNCTION download_evidence.prevent_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Download evidence is append-only'; END $$;
CREATE OR REPLACE TRIGGER tickets_append_only BEFORE UPDATE OR DELETE ON download_evidence.tickets
FOR EACH ROW EXECUTE FUNCTION download_evidence.prevent_mutation();
CREATE OR REPLACE TRIGGER events_append_only BEFORE UPDATE OR DELETE ON download_evidence.events
FOR EACH ROW EXECUTE FUNCTION download_evidence.prevent_mutation();
CREATE OR REPLACE FUNCTION download_evidence.record_transfer(ticket uuid, request uuid, phase_name text, payload jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,download_evidence,pg_temp AS $evidence$
DECLARE initial jsonb;
BEGIN
  IF phase_name NOT IN ('started','finished') OR jsonb_typeof(payload)<>'object' OR octet_length(payload::text)>3000
    OR payload->>'outcome' NOT IN ('stream_started','stream_finished','stream_interrupted','upstream_error')
    OR (payload->>'status')::integer NOT IN (200,206)
    OR (payload->>'expectedBytes')::bigint<0 OR (payload->>'objectBytes')::bigint<0
    OR (payload->>'expectedBytes')::bigint>(payload->>'objectBytes')::bigint
    OR (payload->>'rangeStart')::bigint<0
    OR (payload->>'rangeEnd')::bigint>=(payload->>'objectBytes')::bigint
    OR (payload->>'rangeEnd')::bigint-(payload->>'rangeStart')::bigint+1<>(payload->>'expectedBytes')::bigint
    OR ((payload->>'status')::integer=200 AND ((payload->>'rangeStart')::bigint<>0 OR (payload->>'expectedBytes')::bigint<>(payload->>'objectBytes')::bigint))
    OR ((payload->>'status')::integer=206 AND (payload->>'expectedBytes')::bigint=0)
    OR length(payload->>'etag')>200
    OR EXISTS(SELECT 1 FROM jsonb_each(payload) WHERE key=ANY(ARRAY['outcome','status','expectedBytes','objectBytes','rangeStart','rangeEnd','etag']) AND value='null'::jsonb)
    THEN RAISE EXCEPTION 'Invalid transfer event'; END IF;
  IF NOT (payload ?& ARRAY['outcome','status','expectedBytes','objectBytes','rangeStart','rangeEnd','etag'])
    THEN RAISE EXCEPTION 'Incomplete transfer event'; END IF;
  IF phase_name='started' THEN
    IF payload->>'outcome'<>'stream_started' OR payload->>'bytesStreamed' IS NOT NULL OR NOT EXISTS(SELECT 1 FROM download_evidence.tickets WHERE id=ticket AND expires_at>now())
      THEN RAISE EXCEPTION 'Invalid or expired transfer ticket'; END IF;
  ELSE
    SELECT detail INTO initial FROM download_evidence.events WHERE request_id=request AND ticket_id=ticket AND phase='started';
    IF initial IS NULL OR payload->>'outcome'='stream_started'
      OR (payload - ARRAY['outcome','bytesStreamed','finishedAt'])<>(initial - ARRAY['outcome','bytesStreamed','finishedAt'])
      THEN RAISE EXCEPTION 'Transfer does not match its start record'; END IF;
    IF payload->>'outcome'='stream_finished' AND ((payload->>'bytesStreamed') IS NULL OR (payload->>'bytesStreamed')::bigint<>(payload->>'expectedBytes')::bigint)
      THEN RAISE EXCEPTION 'Incomplete stream cannot be marked finished'; END IF;
    IF payload->>'outcome'<>'stream_finished' AND payload->>'bytesStreamed' IS NOT NULL
      THEN RAISE EXCEPTION 'Interrupted byte count must remain unknown'; END IF;
  END IF;
  INSERT INTO download_evidence.events(request_id,phase,ticket_id,detail) VALUES(request,phase_name,ticket,payload)
    ON CONFLICT DO NOTHING;
  IF NOT EXISTS(SELECT 1 FROM download_evidence.events WHERE request_id=request AND phase=phase_name AND ticket_id=ticket AND detail=payload)
    THEN RAISE EXCEPTION 'Conflicting transfer event'; END IF;
  RETURN 1;
END;
$evidence$;
REVOKE ALL ON ALL TABLES IN SCHEMA download_evidence FROM PUBLIC;
REVOKE ALL ON FUNCTION download_evidence.record_transfer(uuid,uuid,text,jsonb) FROM PUBLIC;
