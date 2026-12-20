-- Direct seed inserts also invoke the profiles CHECK constraint.
grant usage on schema private to service_role;
grant execute on function private.valid_hobbies(text[]) to service_role;
