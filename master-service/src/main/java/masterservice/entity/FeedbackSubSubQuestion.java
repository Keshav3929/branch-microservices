package masterservice.entity;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@EntityListeners(AuditingEntityListener.class)
@Entity
@Table(name = "feedback_sub_sub_question")
@Getter
@Setter
public class FeedbackSubSubQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonBackReference("subQuestion-subSubQuestions")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sub_question_id", nullable = false)
    private FeedbackSubQuestion subQuestion;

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

    @Column(name = "is_required")
    private boolean required;

    @Column(name = "is_active")
    private boolean active;

    @Column(nullable = false)
    private int displayOrder = 0;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(nullable = false)
    private LocalDateTime updatedAt;
}