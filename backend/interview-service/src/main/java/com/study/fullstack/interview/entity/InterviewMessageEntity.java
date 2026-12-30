package com.study.fullstack.interview.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "interview_messages", schema = "interview")
@DynamicUpdate
public class InterviewMessageEntity {

    @Id
    @Column(name = "id", nullable = false)
    private UUID id;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "turn_order", nullable = false)
    private int turnOrder;

    @Column(name = "role", nullable = false, length = 16)
    private String role;

    @Column(name = "phase", nullable = false, length = 32)
    private String phase;

    @Column(name = "input_channel", nullable = false, length = 16)
    private String inputChannel;

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "citation_slug", length = 120)
    private String citationSlug;

    @Column(name = "citation_label", length = 255)
    private String citationLabel;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public InterviewMessageEntity() {
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getSessionId() { return sessionId; }
    public void setSessionId(UUID sessionId) { this.sessionId = sessionId; }
    public int getTurnOrder() { return turnOrder; }
    public void setTurnOrder(int turnOrder) { this.turnOrder = turnOrder; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getPhase() { return phase; }
    public void setPhase(String phase) { this.phase = phase; }
    public String getInputChannel() { return inputChannel; }
    public void setInputChannel(String inputChannel) { this.inputChannel = inputChannel; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    public String getCitationSlug() { return citationSlug; }
    public void setCitationSlug(String citationSlug) { this.citationSlug = citationSlug; }
    public String getCitationLabel() { return citationLabel; }
    public void setCitationLabel(String citationLabel) { this.citationLabel = citationLabel; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
