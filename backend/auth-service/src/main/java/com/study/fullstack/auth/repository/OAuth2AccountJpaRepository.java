package com.study.fullstack.auth.repository;

import com.study.fullstack.auth.entity.OAuth2AccountEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OAuth2AccountJpaRepository extends JpaRepository<OAuth2AccountEntity, UUID> {
    Optional<OAuth2AccountEntity> findByProviderAndProviderUserId(String provider, String providerUserId);

    List<OAuth2AccountEntity> findByUser_Id(UUID userId);
}
