package com.example.claims.claims.repository;

import com.example.claims.claims.domain.Policy;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PolicyRepository extends JpaRepository<Policy, String> {

    List<Policy> findByHolderIdOrderByPolicyNumber(UUID holderId);
}
