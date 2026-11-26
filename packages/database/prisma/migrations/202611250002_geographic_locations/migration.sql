ALTER TABLE "Location" ADD COLUMN "latitude" DOUBLE PRECISION,
                       ADD COLUMN "longitude" DOUBLE PRECISION,
                       ADD CONSTRAINT "Location_coordinate_pair" CHECK (
                         ("latitude" IS NULL) = ("longitude" IS NULL)
                         AND "latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180
                       );
