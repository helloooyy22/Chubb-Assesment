package com.example.claims.claims.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/** Request bodies of the claim commands. Every command carries the claim version the caller last saw. */
public final class Commands {

    private Commands() {
    }

    public record Assign(UUID officerId, @NotNull Long expectedVersion) {
    }

    public record SetReserve(@NotBlank @Pattern(regexp = Money.POSITIVE_PATTERN, message = Money.MESSAGE) String amount,
                             @NotNull Long expectedVersion) {
    }

    public record RequestInfo(@NotBlank @Size(min = 5, max = 1000) String question, @NotNull Long expectedVersion) {
    }

    public record RespondInfo(@NotBlank @Size(min = 5, max = 1000) String response, @NotNull Long expectedVersion) {
    }

    public record Approve(@NotNull Long expectedVersion) {
    }

    public record Settle(@NotBlank @Pattern(regexp = Money.POSITIVE_PATTERN, message = Money.MESSAGE) String settledAmount,
                         @NotNull Long expectedVersion) {
    }

    public record Reject(@NotBlank @Size(min = 5, max = 500) String reason, @NotNull Long expectedVersion) {
    }
}
