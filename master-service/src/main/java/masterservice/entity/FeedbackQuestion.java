package masterservice.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;
import java.util.List;

@EntityListeners(AuditingEntityListener.class)
@Entity
@Table(name = "feedback_question")
@Getter
@Setter
public class FeedbackQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonBackReference("questionnaire-questions")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "questionnaire_id", nullable = false)
    private FeedbackQuestionnaire questionnaire;

    @JsonManagedReference("question-subQuestions")
    @OneToMany(mappedBy = "question", fetch = FetchType.LAZY)
    @OrderBy("displayOrder")
    private List<FeedbackSubQuestion> subQuestions;

    @Column(nullable = false, columnDefinition = "JSON")
    private String questionText;

    @Column(columnDefinition = "JSON")
    private String description;

    @Column(nullable = false, length = 40)
    private String questionType;

    @Column(columnDefinition = "JSON")
    private String options;

    @Column(columnDefinition = "JSON")
    private String placeholder;

    @Column(columnDefinition = "JSON")
    private String defaultValue;

    @Column(columnDefinition = "JSON")
    private String validationConfig;

    @Column(columnDefinition = "JSON")
    private String visibilityCondition;

    @Column(nullable = false)
    private int displayOrder = 0;

    @Column(length = 150)
    private String sectionName;

    private int sectionOrder;

    @Column(name = "is_required")
    private boolean required;

    @Column(name = "is_active")
    private boolean active;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(nullable = false)
    private LocalDateTime updatedAt;
}