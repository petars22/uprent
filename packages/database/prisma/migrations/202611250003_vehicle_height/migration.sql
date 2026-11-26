ALTER TABLE "Vehicle" ADD COLUMN "heightM" DOUBLE PRECISION
  CHECK ("heightM" > 0 AND "heightM" < 'Infinity'::double precision);
