package com.example.claims.claims.web.dto;

import com.example.claims.claims.domain.ClaimType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record CreateClaimRequest(
        @NotBlank String policyNumber,
        @NotNull ClaimType type,
        @NotNull @PastOrPresent(message = "must not be in the future") LocalDate incidentDate,
        @NotBlank @Size(max = 200) String incidentLocation,
        @NotBlank @Size(min = 10, max = 2000) String description,
        @NotBlank @Pattern(regexp = Money.POSITIVE_PATTERN, message = Money.MESSAGE) String claimedAmount) {
}
