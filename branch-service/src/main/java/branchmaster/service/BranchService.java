package branchmaster.service;

import branchmaster.client.DropdownClient;
import branchmaster.dto.BranchAnalyticsDto;
import branchmaster.dto.BranchHistoryDto;
import branchmaster.dto.BranchImportRowValidationDto;
import branchmaster.dto.BranchRequestDto;
import branchmaster.dto.BranchResponseDto;
import branchmaster.dto.BranchSearchRequestDto;
import branchmaster.dto.CreationTrendsDto;
import branchmaster.dto.DropdownOptionsDto;
import branchmaster.entity.Branch;
import branchmaster.exception.BranchException;
import branchmaster.repository.BranchAnalyticsRepository;
import branchmaster.repository.BranchRepository;
import branchmaster.repository.BranchSpecification;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeanUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.cache.annotation.CacheEvict;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Slf4j
@RequiredArgsConstructor
@Service
public class BranchService {

    private final BranchRepository branchRepository;
    private final BranchHistoryService branchHistoryService;
    private final BranchExcelService branchExcelService;
    private final EmailNotificationService emailNotificationService;
    private final NotificationService notificationService;
    private final DropdownClient dropdownClient;
    private final BranchAnalyticsRepository branchAnalyticsRepository;

    private Branch getBranch(Long id) {
        return branchRepository.findById(id).orElseThrow(() -> new BranchException(BranchException.Type.NOT_FOUND));
    }

    private <T> T copy(Object source, T target) {
        BeanUtils.copyProperties(source, target);
        return target;
    }

    private BranchResponseDto toResponse(Branch branch) {
        return copy(branch, new BranchResponseDto());
    }

    public Map<String, Long> counts(BranchSearchRequestDto r) {
        BranchSearchRequestDto scope = new BranchSearchRequestDto();
        scope.setCreatedDateFrom(r.getCreatedDateFrom());
        scope.setCreatedDateTo(r.getCreatedDateTo());
        long total = branchRepository.count(BranchSpecification.search(scope));
        scope.setStatus(true);
        long active = branchRepository.count(BranchSpecification.search(scope));
        return Map.of("total", total, "active", active, "inactive", total - active);
    }

    public CreationTrendsDto getCreationTrends(String granularity, BranchSearchRequestDto filters) {
        filters = filters == null ? new BranchSearchRequestDto() : filters;

        LocalDate from = filters.getCreatedDateFrom();
        LocalDate to = filters.getCreatedDateTo();

        if (from != null && to != null && from.isAfter(to))
            throw new BranchException(BranchException.Type.INVALID_DATE_RANGE);

        String normalized = granularity == null ? "" : granularity.trim().toLowerCase(Locale.ROOT);
        String format = switch (normalized) {
            case "daily" -> "%Y-%m-%d";
            case "weekly" -> "%x-W%v";
            case "monthly" -> "%Y-%m";
            case "yearly" -> "%Y";
            default -> throw new BranchException(BranchException.Type.INVALID_GRANULARITY);
        };
        List<CreationTrendsDto.TrendPoint> trends = branchAnalyticsRepository.findCreationTrendRows(filters, format)
                .stream().map(r -> new CreationTrendsDto.TrendPoint(r.getPeriod(), r.getCount())).toList();

        return new CreationTrendsDto(normalized, trends);
    }

    private void notifyChange(Branch saved, String operation) {
        BranchResponseDto details = toResponse(saved);
        log.info("Registering notification: {} - {}", operation, details.getBranchCode());
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        log.info("Branch transaction committed: {}", details.getBranchCode());
                        try {
                            notificationService.record(operation, details);
                            log.info("Notification recorded: {} - {}", operation, details.getBranchCode());
                        } catch (Exception e) {
                            log.error("Failed to record notification for branch {}", details.getBranchCode(), e);
                        }
                        try {
                            emailNotificationService.sendNotification(operation, details);
                        } catch (Exception e) {
                            log.error("Failed to send email notification for branch {}", details.getBranchCode(), e);
                        }
                    }
                }
        );
    }

    @CacheEvict(cacheNames = "branchAnalytics", allEntries = true)
    @Transactional
    public List<BranchResponseDto> save(List<BranchRequestDto> requests) {

        BranchImportRowValidationDto result = branchExcelService.validateMultiple(requests);

        if (!result.getInvalidRows().isEmpty()) {
            throw new BranchException(result);
        }
        return requests.stream().map(request -> {
            boolean isNew = request.getId() == null;
            Branch branch = isNew ? new Branch() : getBranch(request.getId());
            boolean wasActive = !isNew && branch.isStatus();

            if (isNew) copy(request, branch);
            else BeanUtils.copyProperties(request, branch,
                    "id", "createdAt", "createdBy", "updatedAt", "updatedBy", "isDeleted");

            branch.setDeleted(!branch.isStatus());

            Branch saved = branchRepository.saveAndFlush(branch);

            String operation = isNew ? "CREATE" :
                    wasActive == saved.isStatus() ? "UPDATE" :
                    saved.isStatus() ? "ACTIVATE" : "DEACTIVATE";

            branchHistoryService.saveHistory(saved, operation);
            notifyChange(saved, operation);

            return toResponse(saved);
        }).toList();
    }

    @CacheEvict(cacheNames = "branchAnalytics", allEntries = true)
    @Transactional
    public String deleteById(Long id) {
        Branch branch = getBranch(id);
        branch.setStatus(false);
        branch.setDeleted(true);

        Branch saved = branchRepository.saveAndFlush(branch);
        branchHistoryService.saveHistory(saved, "DELETE");
        notifyChange(saved, "DELETE");
        return "Branch deactivated successfully";
    }

    public Page<BranchResponseDto> search(BranchSearchRequestDto request, Pageable pageable) {
        return branchRepository.findAll(BranchSpecification.search(request), pageable).map(this::toResponse);
    }

    public List<BranchHistoryDto> getHistory(Long branchId) {
        return branchHistoryService.getHistory(branchId);
    }

    public BranchAnalyticsDto getAnalytics(BranchSearchRequestDto filters) {
        filters = filters == null ? new BranchSearchRequestDto() : filters;
        BranchAnalyticsRepository.CountResult counts = branchAnalyticsRepository.findCounts(filters);
        DropdownOptionsDto.Locations locations = dropdownClient.getLocations();
        DropdownOptionsDto.Organizations organizations = dropdownClient.getOrganizations();
        Map<Long, String> regionNames = locations.regions().stream().collect(Collectors.toMap(DropdownOptionsDto.DropdownOptionDto::id, DropdownOptionsDto.DropdownOptionDto::name));
        Map<Long, String> organizationNames = organizations.organizations().stream().collect(Collectors.toMap(DropdownOptionsDto.DropdownOptionDto::id, DropdownOptionsDto.DropdownOptionDto::name));
        List<BranchAnalyticsDto.RegionStats> regions = branchAnalyticsRepository.findRegionAnalytics(filters).stream()
                .map(r -> new BranchAnalyticsDto.RegionStats(regionNames.getOrDefault(r.getRegionId(), "Unknown"), r.getActive(), r.getInactive())).toList();
        List<BranchAnalyticsDto.TypeStats> types = branchAnalyticsRepository.findTypeAnalytics(filters).stream()
                .map(r -> new BranchAnalyticsDto.TypeStats(r.getBranchType(), r.getCount())).toList();
        List<BranchAnalyticsDto.OrganizationStats> orgStats = branchAnalyticsRepository.findOrganizationAnalytics(filters).stream()
                .map(r -> new BranchAnalyticsDto.OrganizationStats(organizationNames.getOrDefault(r.getOrganizationId(), "Unknown"), r.getCount())).toList();
        List<BranchAnalyticsDto.CreationStats> trends = branchAnalyticsRepository.findCreationTrendRows(filters, "%Y-%m-%d").stream()
                .map(r -> new BranchAnalyticsDto.CreationStats(r.getPeriod(), r.getCount())).toList();

        return new BranchAnalyticsDto(counts.getTotal(), counts.getActive(), counts.getInactive(), regions, types, orgStats, trends);
    }
}