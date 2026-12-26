package masterservice.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import commonservice.FeedbackDisplayModes;
import commonservice.FeedbackMapper;
import lombok.RequiredArgsConstructor;
import lombok.SneakyThrows;
import masterservice.dto.FeedbackQuestionnaireRequestDto;
import masterservice.dto.FeedbackQuestionnaireResponseDto;
import masterservice.dto.FeedbackQrCodeResponseDto;
import masterservice.entity.FeedbackQuestionnaire;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQuestionnaireRepository;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

import static commonservice.FeedbackMapper.STRING_LIST;

@Service
@RequiredArgsConstructor
public class FeedbackQuestionnaireService {

    private final FeedbackQuestionService questionService;
    private final FeedbackQuestionnaireRepository questionnaireRepository;
    private final FeedbackMapper feedbackMapper;
    private final FeedbackQrCodeService qrCodeService;

    @Transactional
    public FeedbackQuestionnaireResponseDto save(FeedbackQuestionnaireRequestDto dto) throws JsonProcessingException {

        if (dto.getStartDate() != null && dto.getEndDate() != null && dto.getEndDate().isBefore(dto.getStartDate()))
            throw new FeedbackException(FeedbackException.Type.INVALID_QUESTIONNAIRE_DATE_RANGE);

        boolean duplicateCode = dto.getId() == null
                ? questionnaireRepository.existsByQuestionnaireCode(dto.getQuestionnaireCode())
                : questionnaireRepository.existsByQuestionnaireCodeAndIdNot(
                dto.getQuestionnaireCode(), dto.getId());

        if (duplicateCode)
            throw new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_CODE_EXISTS);

        if (!FeedbackDisplayModes.ALLOWED_MODES.contains(dto.getDisplayMode()))
            throw new FeedbackException(FeedbackException.Type.DISPLAYMODE_NOT_APPLICABLE);

        FeedbackQuestionnaire questionnaire = dto.getId() == null
                ? new FeedbackQuestionnaire()
                : questionnaireRepository.findById(dto.getId())
                  .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        BeanUtils.copyProperties(dto, questionnaire, "id", "languages");
        questionnaire.setLanguages(feedbackMapper.serialize(dto.getLanguages()));

        FeedbackQuestionnaire saved = questionnaireRepository.save(questionnaire);

        if (dto.getId() == null)
            qrCodeService.createQrCodeForQuestionnaire(saved.getId(), saved.getQuestionnaireCode());

        return toResponse(saved);
    }

    @SneakyThrows
    @Transactional(readOnly = true)
    public List<FeedbackQuestionnaireResponseDto> get(Long id) {
        if (id != null) {
            return List.of(questionnaireRepository.findById(id).map(this::toResponse)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND)));
        }
        return questionnaireRepository.findAll().stream().map(this::toResponse).toList();
    }

    @Transactional
    public String deleteById(Long id) {
        FeedbackQuestionnaire questionnaire = questionnaireRepository.findById(id)
                .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND));

        questionnaire.setStatus(false);
        questionnaireRepository.save(questionnaire);
        return "Questionnaire deactivated successfully";
    }

    private FeedbackQuestionnaireResponseDto toResponse(FeedbackQuestionnaire questionnaire) throws JsonProcessingException {
        FeedbackQuestionnaireResponseDto response = new FeedbackQuestionnaireResponseDto();

        BeanUtils.copyProperties(questionnaire, response, "languages", "questions");

        response.setLanguages(feedbackMapper.deserialize(questionnaire.getLanguages(), STRING_LIST));

        response.setQuestions(questionService.get(null, questionnaire.getId()));

        Optional<FeedbackQrCodeResponseDto> qrCode = qrCodeService.get(null, questionnaire.getId()).stream().findFirst();
        qrCode.ifPresent(response::setQrCode);

        return response;
    }
}