package com.study.fullstack.content.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;

@Entity
@Table(name = "sync_logs", schema = "content")
@DynamicUpdate
public class KnowledgeSyncLogEntity {

    @Id
    @Column(length = 64)
    private String id;

    @Column(name = "trigger_source", nullable = false, length = 32)
    private String triggerSource;

    @Column(name = "commit_sha", length = 64)
    private String commitSha;

    @Column(name = "source_label", length = 300)
    private String sourceLabel;

    @Column(name = "added_count", nullable = false)
    private int addedCount;

    @Column(name = "updated_count", nullable = false)
    private int updatedCount;

    @Column(name = "unchanged_count", nullable = false)
    private int unchangedCount;

    @Column(name = "skipped_admin_count", nullable = false)
    private int skippedAdminCount;

    @Column(name = "indexed_chunks", nullable = false)
    private int indexedChunks;

    @Column(name = "synced_at", nullable = false)
    private Instant syncedAt;

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getTriggerSource() {
        return triggerSource;
    }

    public void setTriggerSource(String triggerSource) {
        this.triggerSource = triggerSource;
    }

    public String getCommitSha() {
        return commitSha;
    }

    public void setCommitSha(String commitSha) {
        this.commitSha = commitSha;
    }

    public String getSourceLabel() {
        return sourceLabel;
    }

    public void setSourceLabel(String sourceLabel) {
        this.sourceLabel = sourceLabel;
    }

    public int getAddedCount() {
        return addedCount;
    }

    public void setAddedCount(int addedCount) {
        this.addedCount = addedCount;
    }

    public int getUpdatedCount() {
        return updatedCount;
    }

    public void setUpdatedCount(int updatedCount) {
        this.updatedCount = updatedCount;
    }

    public int getUnchangedCount() {
        return unchangedCount;
    }

    public void setUnchangedCount(int unchangedCount) {
        this.unchangedCount = unchangedCount;
    }

    public int getSkippedAdminCount() {
        return skippedAdminCount;
    }

    public void setSkippedAdminCount(int skippedAdminCount) {
        this.skippedAdminCount = skippedAdminCount;
    }

    public int getIndexedChunks() {
        return indexedChunks;
    }

    public void setIndexedChunks(int indexedChunks) {
        this.indexedChunks = indexedChunks;
    }

    public Instant getSyncedAt() {
        return syncedAt;
    }

    public void setSyncedAt(Instant syncedAt) {
        this.syncedAt = syncedAt;
    }
}
