
package masterservice.repository;

import masterservice.entity.FeedbackQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FeedbackQuestionRepository extends JpaRepository<FeedbackQuestion, Long> {

    List<FeedbackQuestion> findByQuestionnaire_Id(Long questionnaireId);

    @Query("""
        SELECT DISTINCT q
        FROM FeedbackQuestion q
        LEFT JOIN FETCH q.subQuestions subQuestion
        LEFT JOIN FETCH subQuestion.subSubQuestions
        WHERE q.id = :id
        """)
    Optional<FeedbackQuestion> findWithSubQuestions(@Param("id") Long id);

    @Query("""
        SELECT DISTINCT q
        FROM FeedbackQuestion q
        LEFT JOIN FETCH q.subQuestions subQuestion
        LEFT JOIN FETCH subQuestion.subSubQuestions
        WHERE q.questionnaire.id = :id
        """)
    List<FeedbackQuestion> findWithSubQuestionsByQuestionnaireId(@Param("id") Long id);
}
