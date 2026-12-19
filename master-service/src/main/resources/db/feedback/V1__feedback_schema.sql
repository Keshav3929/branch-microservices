-- 1. Questionnaire Master
CREATE TABLE feedback_questionnaire
(
    id                 BIGINT PRIMARY KEY AUTO_INCREMENT,
    questionnaire_name VARCHAR(150) NOT NULL,
    questionnaire_code VARCHAR(50)  NOT NULL UNIQUE,
    description        TEXT,
    languages          JSON         NOT NULL,
    response_mode      VARCHAR(30)  NOT NULL DEFAULT 'ALL_QUESTIONS',
    start_date         DATE,
    end_date           DATE,
    status             TINYINT(1) NOT NULL DEFAULT 1,
    created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Main Questions
CREATE TABLE feedback_question
(
    id                   BIGINT PRIMARY KEY AUTO_INCREMENT,
    questionnaire_id     BIGINT      NOT NULL,
    question_text        JSON        NOT NULL,
    description          JSON,
    question_type        VARCHAR(40) NOT NULL,
    options              JSON,
    placeholder          JSON,
    default_value        JSON,
    validation_config    JSON,
    visibility_condition JSON,
    is_required          TINYINT(1) NOT NULL DEFAULT 0,
    display_order        INT         NOT NULL DEFAULT 0,
    section_name         VARCHAR(150),
    section_order        INT         NOT NULL DEFAULT 0,
    is_active            TINYINT(1) NOT NULL DEFAULT 1,
    created_at           DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_feedback_questionnaire
        FOREIGN KEY (questionnaire_id)
            REFERENCES feedback_questionnaire (id)
            ON DELETE CASCADE,

    INDEX                idx_feedback_questionnaire (questionnaire_id)
);

-- 3. Sub-Questions
CREATE TABLE feedback_sub_question
(
    id                   BIGINT PRIMARY KEY AUTO_INCREMENT,
    question_id          BIGINT      NOT NULL,
    question_text        JSON        NOT NULL,
    description          JSON,
    question_type        VARCHAR(40) NOT NULL,
    options              JSON,
    placeholder          JSON,
    default_value        JSON,
    validation_config    JSON,
    visibility_condition JSON,
    is_required          TINYINT(1) NOT NULL DEFAULT 0,
    display_order        INT         NOT NULL DEFAULT 0,
    is_active            TINYINT(1) NOT NULL DEFAULT 1,
    created_at           DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_feedback_sub_question
        FOREIGN KEY (question_id)
            REFERENCES feedback_question (id)
            ON DELETE CASCADE,

    INDEX                idx_feedback_sub_question (question_id)
);

-- 4. Sub-Sub-Questions
CREATE TABLE feedback_sub_sub_question
(
    id                   BIGINT PRIMARY KEY AUTO_INCREMENT,
    sub_question_id      BIGINT      NOT NULL,
    question_text        JSON        NOT NULL,
    description          JSON,
    question_type        VARCHAR(40) NOT NULL,
    options              JSON,
    placeholder          JSON,
    default_value        JSON,
    validation_config    JSON,
    visibility_condition JSON,
    is_required          TINYINT(1) NOT NULL DEFAULT 0,
    display_order        INT         NOT NULL DEFAULT 0,
    is_active            TINYINT(1) NOT NULL DEFAULT 1,
    created_at           DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_feedback_sub_sub_question
        FOREIGN KEY (sub_question_id)
            REFERENCES feedback_sub_question (id)
            ON DELETE CASCADE,

    INDEX                idx_feedback_sub_sub_question (sub_question_id)
);

-- 5. QR Code Master
CREATE TABLE feedback_qr_code
(
    id               BIGINT PRIMARY KEY AUTO_INCREMENT,
    qr_name          VARCHAR(150) NOT NULL,
    qr_code          VARCHAR(100) NOT NULL UNIQUE,
    questionnaire_id BIGINT       NOT NULL,
    status           TINYINT(1) NOT NULL DEFAULT 1,
    created_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_feedback_qr_questionnaire
        FOREIGN KEY (questionnaire_id)
            REFERENCES feedback_questionnaire (id),

    INDEX            idx_feedback_qr_questionnaire (questionnaire_id)
);

-- 6. Feedback Responses
CREATE TABLE feedback_response
(
    id                     BIGINT PRIMARY KEY AUTO_INCREMENT,
    questionnaire_id       BIGINT       NOT NULL,
    qr_code_id             BIGINT,
    respondent_name        VARCHAR(150) NOT NULL,
    mobile_number          VARCHAR(20)  NOT NULL,
    email                  VARCHAR(150),
    language               VARCHAR(10)  NOT NULL,
    responses              JSON         NOT NULL,
    questionnaire_snapshot JSON         NOT NULL,
    submission_status      VARCHAR(30)  NOT NULL DEFAULT 'SUBMITTED',
    submitted_at           DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at             DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_feedback_response_questionnaire
        FOREIGN KEY (questionnaire_id)
            REFERENCES feedback_questionnaire (id),

    CONSTRAINT fk_feedback_response_qr
        FOREIGN KEY (qr_code_id)
            REFERENCES feedback_qr_code (id)
            ON DELETE SET NULL,

    INDEX                  idx_feedback_response_questionnaire (questionnaire_id),
    INDEX                  idx_feedback_response_qr (qr_code_id),
    INDEX                  idx_feedback_response_submitted (submitted_at)
);