package com.study.fullstack.content;

import com.study.fullstack.content.model.ContentModels.CourseDetailDto;
import com.study.fullstack.content.model.ContentModels.CourseSummaryDto;
import com.study.fullstack.content.service.ContentCatalogService;
import com.study.fullstack.content.service.DocxToMarkdownConverter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ContentCatalogServiceTest {

    private ContentCatalogService catalogService;

    @BeforeEach
    void setUp() {
        catalogService = new ContentCatalogService(new DocxToMarkdownConverter());
        catalogService.initializeCatalog();
    }

    @Test
    void filtersCoursesByRoleLanguageAndCompanyAxes() {
        List<CourseSummaryDto> roleCourses = catalogService.getCourses(null, "ROLE", null, null, null, null);
        List<CourseSummaryDto> languageCourses = catalogService.getCourses(null, "LANGUAGE", null, null, null, null);
        List<CourseSummaryDto> companyCourses = catalogService.getCourses(null, "COMPANY", null, null, null, null);

        assertThat(roleCourses).hasSize(3);
        assertThat(languageCourses).hasSize(3);
        assertThat(companyCourses).hasSize(3);
    }

    @Test
    void searchesAndFiltersByCompanyLanguageAndQuery() {
        List<CourseSummaryDto> vietfin = catalogService.getCourses(null, null, null, null, "VietFin", null);
        assertThat(vietfin).hasSize(1);
        assertThat(vietfin.get(0).slug()).isEqualTo("company-vietfin-tech");

        List<CourseSummaryDto> tsCourses = catalogService.getCourses(null, null, null, "TypeScript", null, null);
        assertThat(tsCourses)
                .extracting(CourseSummaryDto::slug)
                .contains("role-frontend-react", "lang-typescript-react", "company-cloudscale-labs");

        List<CourseSummaryDto> resilienceMatches = catalogService.getCourses(null, null, null, null, null, "Resilience4j");
        assertThat(resilienceMatches)
                .extracting(CourseSummaryDto::slug)
                .contains("company-vietfin-tech");
    }

    @Test
    void returnsCourseDetailWithLinkedQuestionBankMetadata() {
        CourseDetailDto detail = catalogService.getCourseBySlug("company-vietfin-tech");
        assertThat(detail.category()).isEqualTo("COMPANY");
        assertThat(detail.targetCompany()).isEqualTo("VietFin Tech");
        assertThat(detail.linkedQuestionBankId()).isEqualTo("bank-vietfin-java");
        assertThat(detail.estimatedHours()).isEqualTo(10);
    }
}
