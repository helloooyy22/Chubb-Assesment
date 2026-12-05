-- Dev only: password equals the user name. One database per service (decision D11).
CREATE USER claims WITH PASSWORD 'claims';
CREATE USER reporting WITH PASSWORD 'reporting';
CREATE DATABASE claimsdb OWNER claims;
CREATE DATABASE reportingdb OWNER reporting;
