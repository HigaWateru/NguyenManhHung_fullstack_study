package com.study.fullstack.content;

import com.study.fullstack.content.model.ContentModels.CourseDetailDto;
import com.study.fullstack.content.model.ContentModels.CourseSummaryDto;
import com.study.fullstack.content.model.ContentModels.LessonDetailDto;
import com.study.fullstack.content.model.ContentModels.LessonExerciseDto;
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
    void filtersCoursesByRoleLanguageCompanyAndExcludesPrivate() {
        List<CourseSummaryDto> roleCourses = catalogService.getCourses(null, "ROLE", null, null, null, null, null, false);
        List<CourseSummaryDto> languageCourses = catalogService.getCourses(null, "LANGUAGE", null, null, null, null, null, false);
        List<CourseSummaryDto> companyCourses = catalogService.getCourses(null, "COMPANY", null, null, null, null, null, false);

        assertThat(roleCourses).hasSize(12);
        assertThat(languageCourses).hasSize(4);
        assertThat(companyCourses).hasSize(3);
        assertThat(companyCourses)
                .extracting(CourseSummaryDto::slug)
                .doesNotContain("company-apexpay-securities");
    }

    @Test
    void filtersCoursesByLevelAndRoleAndLanguage() {
        List<CourseSummaryDto> fresherBackend = catalogService.getCourses(
                null, "ROLE", "Backend Engineer", null, "Fresher", null, null, false
        );
        assertThat(fresherBackend)
                .extracting(CourseSummaryDto::slug)
                .containsExactly("role-backend-fresher");

        List<CourseSummaryDto> seniorCourses = catalogService.getCourses(
                null, null, null, null, "Senior", null, null, false
        );
        assertThat(seniorCourses)
                .extracting(CourseSummaryDto::slug)
                .contains("role-backend-senior", "role-frontend-senior", "role-fullstack-senior", "lang-java-spring");

        List<CourseSummaryDto> vietfin = catalogService.getCourses(null, null, null, null, null, "VietFin", null, false);
        assertThat(vietfin).hasSize(1);
        assertThat(vietfin.get(0).slug()).isEqualTo("company-vietfin-tech");

        List<CourseSummaryDto> tsCourses = catalogService.getCourses(null, null, null, "TypeScript", null, null, null, false);
        assertThat(tsCourses)
                .extracting(CourseSummaryDto::slug)
                .contains("role-frontend-react", "lang-typescript-react", "company-cloudscale-labs");
    }

    @Test
    void returnsCourseDetailWithLinkedQuestionBankMetadata() {
        CourseDetailDto detail = catalogService.getCourseBySlug("company-vietfin-tech");
        assertThat(detail.category()).isEqualTo("COMPANY");
        assertThat(detail.targetCompany()).isEqualTo("VietFin Tech");
        assertThat(detail.linkedQuestionBankId()).isEqualTo("bank-vietfin-java");
        assertThat(detail.estimatedHours()).isEqualTo(10);
        assertThat(detail.outcomes()).isNotEmpty();
    }

    @Test
    void seedsEnrichedJudge0AndLinuxTerminalExercisesAcrossLessons() {
        List<LessonExerciseDto> sbExercises = catalogService.getExercisesByLessonSlug("spring-boot-microservices");
        assertThat(sbExercises).hasSize(2);
        assertThat(sbExercises.get(0).executionMode()).isEqualTo("JUDGE0_EXECUTION");
        assertThat(sbExercises.get(0).linuxCommands()).contains("judge0 run");

        List<LessonExerciseDto> dockerExercises = catalogService.getExercisesByLessonSlug("docker-containerization");
        assertThat(dockerExercises).hasSize(2);
        assertThat(dockerExercises.get(0).executionMode()).isEqualTo("DEVOPS_PTY_SANDBOX");
        assertThat(dockerExercises.get(0).linuxCommands()).contains("hadolint Dockerfile", "verify");

        LessonDetailDto sqlLesson = catalogService.getLessonBySlug("transactions-isolation-locking");
        assertThat(sqlLesson.exercises()).isNotEmpty();
        assertThat(sqlLesson.exercises().get(0).judge0LanguageId()).isEqualTo(82);

        assertThat(catalogService.getExercisesByLessonSlug("vm-server-deployment")).hasSize(1);
        assertThat(catalogService.getExercisesByLessonSlug("ci-cd-aws-deployment")).hasSize(1);
        assertThat(catalogService.getExercisesByLessonSlug("ai-integration-foundation")).hasSize(1);
    }
}
