package masterservice.entity;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@EntityListeners(AuditingEntityListener.class)
@Entity
@Table(name = "feedback_questionnaire")
@Getter
@Setter
public class FeedbackQuestionnaire {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonManagedReference("questionnaire-questions")
    @OneToMany(mappedBy = "questionnaire", fetch = FetchType.LAZY)
    private List<FeedbackQuestion> questions;

    @Column(nullable = false, length = 150)
    private String questionnaireName;

    @Column(nullable = false, unique = true, length = 50)
    private String questionnaireCode;

    private String description;

    @Column(nullable = false, columnDefinition = "JSON")
    private String languages;

    @Column(name = "display_mode", nullable = false, length = 30)
    private String displayMode;

    private LocalDate startDate;

    private LocalDate endDate;

    private boolean status;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(nullable = false)
    private LocalDateTime updatedAt;
}