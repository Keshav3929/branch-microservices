-- Migration to rename response_mode to display_mode
ALTER TABLE feedback_questionnaire
CHANGE COLUMN response_mode display_mode VARCHAR(30) NOT NULL DEFAULT 'ALL_QUESTIONS';