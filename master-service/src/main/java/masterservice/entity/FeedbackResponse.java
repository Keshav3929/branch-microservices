package masterservice.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@EntityListeners(AuditingEntityListener.class)
@Entity
@Table(name = "feedback_response")
@Getter
@Setter
public class FeedbackResponse {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long questionnaireId;

    private Long qrCodeId;

    @Column(nullable = false, length = 150)
    private String respondentName;

    @Column(nullable = false, length = 20)
    private String mobileNumber;

    @Column(length = 150)
    private String email;

    @Column(nullable = false, length = 10)
    private String language;

    @Column(nullable = false, columnDefinition = "JSON")
    private String responses;

    @Column(nullable = false, columnDefinition = "JSON")
    private String questionnaireSnapshot;

    @Column(nullable = false, length = 30)
    private String submissionStatus;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime submittedAt;
}