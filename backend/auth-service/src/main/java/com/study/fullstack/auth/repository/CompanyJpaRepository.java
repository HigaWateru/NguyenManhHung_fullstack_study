package com.study.fullstack.auth.repository;

import com.study.fullstack.auth.entity.CompanyEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CompanyJpaRepository extends JpaRepository<CompanyEntity, UUID> {

    Optional<CompanyEntity> findFirstByOwnerUser_IdOrderByCreatedAtAsc(UUID ownerUserId);

    Optional<CompanyEntity> findByDomainIgnoreCase(String domain);

    boolean existsByDomainIgnoreCaseAndOwnerUser_IdNot(String domain, UUID ownerUserId);

    List<CompanyEntity> findAllByOrderByCreatedAtDesc();
}
