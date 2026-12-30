package com.study.fullstack.interview.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;

@Entity
@Table(name = "company_hiring_profiles", schema = "interview")
@DynamicUpdate
public class CompanyHiringProfileEntity {

    @Id
    @Column(name = "id", nullable = false, length = 64)
    private String id;

    @Column(name = "company_name", nullable = false, length = 150)
    private String companyName;

    @Column(name = "archetype", nullable = false, length = 64)
    private String archetype;

    @Column(name = "position_title", nullable = false, length = 180)
    private String positionTitle;

    @Column(name = "target_level", nullable = false, length = 32)
    private String targetLevel;

    @Column(name = "tech_stack_csv", nullable = false, length = 500)
    private String techStackCsv;

    @Column(name = "min_pass_score", nullable = false)
    private int minPassScore;

    @Column(name = "rubric_weights_json", nullable = false, columnDefinition = "TEXT")
    private String rubricWeightsJson;

    @Column(name = "linked_challenge_bank_id", length = 64)
    private String linkedChallengeBankId;

    @Column(name = "approval_status", nullable = false, length = 32)
    private String approvalStatus;

    @Column(name = "is_public", nullable = false)
    private boolean isPublic;

    @Column(name = "summary", nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public CompanyHiringProfileEntity() {
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }
    public String getArchetype() { return archetype; }
    public void setArchetype(String archetype) { this.archetype = archetype; }
    public String getPositionTitle() { return positionTitle; }
    public void setPositionTitle(String positionTitle) { this.positionTitle = positionTitle; }
    public String getTargetLevel() { return targetLevel; }
    public void setTargetLevel(String targetLevel) { this.targetLevel = targetLevel; }
    public String getTechStackCsv() { return techStackCsv; }
    public void setTechStackCsv(String techStackCsv) { this.techStackCsv = techStackCsv; }
    public int getMinPassScore() { return minPassScore; }
    public void setMinPassScore(int minPassScore) { this.minPassScore = minPassScore; }
    public String getRubricWeightsJson() { return rubricWeightsJson; }
    public void setRubricWeightsJson(String rubricWeightsJson) { this.rubricWeightsJson = rubricWeightsJson; }
    public String getLinkedChallengeBankId() { return linkedChallengeBankId; }
    public void setLinkedChallengeBankId(String linkedChallengeBankId) { this.linkedChallengeBankId = linkedChallengeBankId; }
    public String getApprovalStatus() { return approvalStatus; }
    public void setApprovalStatus(String approvalStatus) { this.approvalStatus = approvalStatus; }
    public boolean isPublic() { return isPublic; }
    public void setPublic(boolean aPublic) { isPublic = aPublic; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
