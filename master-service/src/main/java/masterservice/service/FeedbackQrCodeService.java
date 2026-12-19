package masterservice.service;

import lombok.RequiredArgsConstructor;
import masterservice.dto.FeedbackQrCodeRequestDto;
import masterservice.dto.FeedbackQrCodeResponseDto;
import masterservice.entity.FeedbackQrCode;
import masterservice.exception.FeedbackException;
import masterservice.repository.FeedbackQrCodeRepository;
import masterservice.repository.FeedbackQuestionnaireRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.BeanUtils;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class FeedbackQrCodeService {

    private final FeedbackQrCodeRepository qrCodeRepository;
    private final FeedbackQuestionnaireRepository questionnaireRepository;

    private FeedbackQrCodeResponseDto toResponse(FeedbackQrCode qrCode) {
        FeedbackQrCodeResponseDto response = new FeedbackQrCodeResponseDto();
        BeanUtils.copyProperties(qrCode, response);
        return response;
    }

    @Transactional
    public FeedbackQrCodeResponseDto save(FeedbackQrCodeRequestDto dto) {
        if (!questionnaireRepository.existsById(dto.getQuestionnaireId())) {
            throw new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND);
        }

        FeedbackQrCode qrCode = dto.getId() == null
                ? new FeedbackQrCode()
                : qrCodeRepository.findById(dto.getId())
                  .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QR_CODE_NOT_FOUND));

        BeanUtils.copyProperties(dto, qrCode, "id", "qrCode");

        if (qrCode.getQrCode() == null || qrCode.getQrCode().isBlank()) {
            qrCode.setQrCode(UUID.randomUUID().toString());
        }

        return toResponse(qrCodeRepository.save(qrCode));
    }

    @Transactional
    public void createQrCodeForQuestionnaire(Long questionnaireId, String questionnaireCode) {
        if (!questionnaireRepository.existsById(questionnaireId)) {
            throw new FeedbackException(FeedbackException.Type.QUESTIONNAIRE_NOT_FOUND);
        }

        if (qrCodeRepository.findByQuestionnaireId(questionnaireId).stream().findFirst().isPresent()) {
            throw new FeedbackException(FeedbackException.Type.INVALID_REQUEST);
        }

        FeedbackQrCode qrCode = new FeedbackQrCode();
        qrCode.setQrName("QR-" + questionnaireCode);
        qrCode.setQrCode(UUID.randomUUID().toString());
        qrCode.setQuestionnaireId(questionnaireId);
        qrCode.setStatus(true);

        toResponse(qrCodeRepository.save(qrCode));
    }

    @Transactional(readOnly = true)
    public List<FeedbackQrCodeResponseDto> get(Long id, Long questionnaireId) {

        if (id != null) {
            return List.of(qrCodeRepository.findById(id).map(this::toResponse)
                    .orElseThrow(() -> new FeedbackException(FeedbackException.Type.QR_CODE_NOT_FOUND)));
        }
        return (questionnaireId == null
                ? qrCodeRepository.findAll()
                : qrCodeRepository.findByQuestionnaireId(questionnaireId))
                .stream().map(this::toResponse).toList();
    }
}