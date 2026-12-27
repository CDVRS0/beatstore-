-- Additive, isolated schema: no order/customer/Prisma tables are changed.
CREATE SCHEMA IF NOT EXISTS security_audit;
CREATE SEQUENCE IF NOT EXISTS security_audit.event_sequence;
CREATE TABLE IF NOT EXISTS security_audit.events (
  slot integer PRIMARY KEY CHECK (slot >= 0 AND slot < 10000),
  sequence_id bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  app varchar(16) NOT NULL,
  event varchar(48) NOT NULL,
  scope varchar(128) NOT NULL,
  status integer NOT NULL CHECK (status BETWEEN 200 AND 599)
);
CREATE INDEX IF NOT EXISTS security_audit_created_at ON security_audit.events(created_at DESC);
CREATE OR REPLACE FUNCTION security_audit.record_event(app_name text, event_name text, event_scope text, http_status integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, security_audit, pg_temp
AS $audit$
DECLARE n bigint;
BEGIN
  IF app_name NOT IN ('beatstore','cdvrssite') OR event_name NOT IN (
    'request_rejected','handler_error','rate_limited','login_rejected','login_accepted',
    'registration_created','webhook_signature_rejected','delivery_failed','enquiry_accepted'
  ) OR length(event_scope) > 128 OR event_scope !~ '^[a-zA-Z0-9_/:.\[\]-]{1,128}$'
    OR http_status NOT BETWEEN 200 AND 599 THEN
    RAISE EXCEPTION 'Invalid security event';
  END IF;
  n := nextval('security_audit.event_sequence');
  INSERT INTO security_audit.events(slot, sequence_id, created_at, app, event, scope, status)
    VALUES ((n % 10000)::integer, n, now(), app_name, event_name, event_scope, http_status)
  ON CONFLICT (slot) DO UPDATE SET sequence_id=EXCLUDED.sequence_id, created_at=EXCLUDED.created_at,
    app=EXCLUDED.app, event=EXCLUDED.event, scope=EXCLUDED.scope, status=EXCLUDED.status;
END;
$audit$;
REVOKE ALL ON SCHEMA security_audit FROM PUBLIC;
REVOKE ALL ON FUNCTION security_audit.record_event(text,text,text,integer) FROM PUBLIC;
CREATE OR REPLACE FUNCTION security_audit.record_site_event(event_name text, event_scope text, http_status integer)
RETURNS void LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, security_audit, pg_temp
AS $$ SELECT security_audit.record_event('cdvrssite', event_name, event_scope, http_status) $$;
REVOKE ALL ON FUNCTION security_audit.record_site_event(text,text,integer) FROM PUBLIC;
