# PostgreSQL with PostGIS for EXP-006 and the Keep (Q-014). Built from the official
# multi-architecture image because postgis/postgis is published for amd64 only;
# PostGIS comes from the PostgreSQL project's apt repository already set up in it.
FROM postgres:18-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35

RUN apt-get update \
 && apt-get install -y --no-install-recommends "postgresql-${PG_MAJOR}-postgis-3" \
 && rm -rf /var/lib/apt/lists/*
