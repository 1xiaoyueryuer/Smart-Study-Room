-- New final feedback enters a distinct owner-response window. Existing waiting
-- records remain readable and retain their original confirmation behavior.
ALTER TABLE complaints DROP CONSTRAINT complaints_status_check;
ALTER TABLE complaints DROP CONSTRAINT complaints_handler_check;
ALTER TABLE complaints ADD CONSTRAINT complaints_status_check CHECK(status IN('submitted','processing','processed','awaiting_confirmation','closed','withdrawn'));
ALTER TABLE complaints ADD CONSTRAINT complaints_handler_check CHECK((status IN('submitted','withdrawn') AND handler_id IS NULL AND accepted_at IS NULL) OR (status IN('processing','processed','awaiting_confirmation','closed') AND handler_id IS NOT NULL AND accepted_at IS NOT NULL));

ALTER TABLE complaint_events ADD COLUMN response_rating SMALLINT;
ALTER TABLE complaint_events ADD CONSTRAINT complaint_events_response_rating_check CHECK(
    (event_type='confirmed' AND (response_rating IS NULL OR response_rating BETWEEN 1 AND 5)) OR
    (event_type<>'confirmed' AND response_rating IS NULL)
);
