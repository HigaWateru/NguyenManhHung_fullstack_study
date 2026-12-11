package com.study.fullstack.auth.repository;

import com.study.fullstack.auth.entity.OAuth2ExchangeCodeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface OAuth2ExchangeCodeJpaRepository extends JpaRepository<OAuth2ExchangeCodeEntity, UUID> {
    Optional<OAuth2ExchangeCodeEntity> findByCodeHash(String codeHash);
}
