#!/usr/bin/env bash
# Joins the migrations into one file to paste into the Supabase SQL editor.
cd "$(dirname "$0")"
{ echo "-- Built from supabase/migrations by build-setup.sh. All of it applies, or none of it."; echo "begin;"; cat migrations/*.sql; echo "commit;"; } > setup.sql
