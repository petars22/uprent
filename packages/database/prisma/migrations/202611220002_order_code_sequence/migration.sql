BEGIN;

CREATE SEQUENCE "TransportOrder_code_seq";

ALTER SEQUENCE "TransportOrder_code_seq" OWNED BY "TransportOrder"."code";
ALTER TABLE "TransportOrder"
    ALTER COLUMN "code" SET DEFAULT ('N'::text || nextval('"TransportOrder_code_seq"'::regclass)::text);

SELECT setval(
    '"TransportOrder_code_seq"'::regclass,
    GREATEST(10, MAX(substring("code" FROM '^N([0-9]{1,18})$')::bigint))
)
FROM "TransportOrder";

COMMIT;
