package com.study.fullstack.auth.repository;

import com.study.fullstack.auth.entity.RefreshTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenJpaRepository extends JpaRepository<RefreshTokenEntity, UUID> {

    Optional<RefreshTokenEntity> findByTokenHash(String tokenHash);

    long countByUser_IdAndRevokedFalseAndExpiresAtAfter(UUID userId, Instant now);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update RefreshTokenEntity rt set rt.revoked = true where rt.tokenFamilyId = :familyId and rt.revoked = false")
    int revokeFamily(@Param("familyId") UUID familyId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update RefreshTokenEntity rt set rt.revoked = true where rt.user.id = :userId and rt.revoked = false")
    int revokeAllForUser(@Param("userId") UUID userId);
}
