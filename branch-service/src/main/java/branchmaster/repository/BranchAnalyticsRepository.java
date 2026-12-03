package branchmaster.repository;

import branchmaster.dto.BranchSearchRequestDto;
import branchmaster.entity.Branch;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BranchAnalyticsRepository extends Repository<Branch, Long> {

    String FILTERS = """
            (:#{#f.search} IS NULL OR
                LOWER(b.branchCode) = LOWER(TRIM(:#{#f.search})) OR
                LOWER(b.branchName) = LOWER(TRIM(:#{#f.search})))
            AND (:#{#f.branchCode} IS NULL OR
                LOWER(b.branchCode) = LOWER(TRIM(:#{#f.branchCode})))
            AND (:#{#f.branchName} IS NULL OR
                LOWER(b.branchName) = LOWER(TRIM(:#{#f.branchName})))
            AND (:#{#f.organizationId == null || #f.organizationId.isEmpty()} = true OR
                b.organizationId IN :#{#f.organizationId})
            AND (:#{#f.regionId == null || #f.regionId.isEmpty()} = true OR
                b.regionId IN :#{#f.regionId})
            AND (:#{#f.countryId == null || #f.countryId.isEmpty()} = true OR
                b.countryId IN :#{#f.countryId})
            AND (:#{#f.branchType == null || #f.branchType.isEmpty()} = true OR
                b.branchType IN :#{#f.branchType})
            AND (:#{#f.status} IS NULL OR b.status = :#{#f.status})
            AND (:#{#f.createdDateFrom == null} = true OR
                b.createdAt >= :#{#f.createdDateFrom == null ? null : #f.createdDateFrom.atStartOfDay()})
            AND (:#{#f.createdDateTo == null} = true OR
                b.createdAt < :#{#f.createdDateTo == null ? null : #f.createdDateTo.plusDays(1).atStartOfDay()})
            """;

    @Query("SELECT COUNT(b) AS total, " +
            "COALESCE(SUM(CASE WHEN b.status = true THEN 1 ELSE 0 END), 0) AS active, " +
            "COALESCE(SUM(CASE WHEN b.status = false THEN 1 ELSE 0 END), 0) AS inactive " +
            "FROM Branch b WHERE " + FILTERS)
    CountResult findCounts(@Param("f") BranchSearchRequestDto filters);

    @Query("SELECT b.regionId AS regionId, " +
            "SUM(CASE WHEN b.status = true THEN 1 ELSE 0 END) AS active, " +
            "SUM(CASE WHEN b.status = false THEN 1 ELSE 0 END) AS inactive " +
            "FROM Branch b WHERE " + FILTERS + " GROUP BY b.regionId")
    List<RegionResult> findRegionAnalytics(
            @Param("f") BranchSearchRequestDto filters
    );

    @Query("SELECT b.branchType AS branchType, COUNT(b) AS count " +
            "FROM Branch b WHERE " + FILTERS + " GROUP BY b.branchType")
    List<TypeResult> findTypeAnalytics(
            @Param("f") BranchSearchRequestDto filters
    );

    @Query("SELECT b.organizationId AS organizationId, COUNT(b) AS count " +
            "FROM Branch b WHERE " + FILTERS + " GROUP BY b.organizationId")
    List<OrganizationResult> findOrganizationAnalytics(
            @Param("f") BranchSearchRequestDto filters
    );

    @Query("SELECT FUNCTION('DATE_FORMAT', b.createdAt, :format) AS period, " +
            "COUNT(b) AS count " +
            "FROM Branch b WHERE b.createdAt IS NOT NULL AND " + FILTERS +
            " GROUP BY FUNCTION('DATE_FORMAT', b.createdAt, :format) " +
            "ORDER BY FUNCTION('DATE_FORMAT', b.createdAt, :format)")
    List<CreationResult> findCreationTrendRows(
            @Param("f") BranchSearchRequestDto filters,
            @Param("format") String format
    );

    interface CountResult {
        Long getTotal();
        Long getActive();
        Long getInactive();
    }

    interface RegionResult {
        Long getRegionId();
        Long getActive();
        Long getInactive();
    }

    interface TypeResult {
        String getBranchType();
        Long getCount();
    }

    interface OrganizationResult {
        Long getOrganizationId();
        Long getCount();
    }

    interface CreationResult {
        String getPeriod();
        Long getCount();
    }
}