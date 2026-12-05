package com.example.claims.claims.repository;

import com.example.claims.claims.domain.Team;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeamRepository extends JpaRepository<Team, UUID> {

    Optional<Team> findByMarketCode(String marketCode);
}
