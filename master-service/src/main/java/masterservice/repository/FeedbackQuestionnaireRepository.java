
package masterservice.repository;

import masterservice.entity.FeedbackQuestionnaire;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface FeedbackQuestionnaireRepository extends JpaRepository<FeedbackQuestionnaire, Long> {

    boolean existsByQuestionnaireCode(String questionnaireCode);

    boolean existsByQuestionnaireCodeAndIdNot(String questionnaireCode, Long id);

    @Query("""
        SELECT DISTINCT q
        FROM FeedbackQuestionnaire q
        LEFT JOIN FETCH q.questions question
        LEFT JOIN FETCH question.subQuestions subQuestion
        LEFT JOIN FETCH subQuestion.subSubQuestions
        WHERE q.id = :id
        """)
    Optional<FeedbackQuestionnaire> findWithQuestions(@Param("id") Long id);
}
