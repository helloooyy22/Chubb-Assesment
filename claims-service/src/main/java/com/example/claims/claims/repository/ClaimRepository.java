package com.example.claims.claims.repository;

import com.example.claims.claims.domain.Claim;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface ClaimRepository extends JpaRepository<Claim, UUID>, JpaSpecificationExecutor<Claim> {

    @Query(value = "select nextval('claim_reference_seq')", nativeQuery = true)
    long nextReferenceNumber();
}
