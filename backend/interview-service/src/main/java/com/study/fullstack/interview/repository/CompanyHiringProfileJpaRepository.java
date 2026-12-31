package com.study.fullstack.interview.repository;

import com.study.fullstack.interview.entity.CompanyHiringProfileEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CompanyHiringProfileJpaRepository extends JpaRepository<CompanyHiringProfileEntity, String> {
    List<CompanyHiringProfileEntity> findByApprovalStatusAndIsPublicTrue(String approvalStatus);

    List<CompanyHiringProfileEntity> findAllByOrderByUpdatedAtDesc();
}
