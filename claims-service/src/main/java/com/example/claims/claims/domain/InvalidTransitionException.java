package com.example.claims.claims.domain;

/** The action is not allowed in the claim's current status or for this actor (HTTP 409). */
public class InvalidTransitionException extends RuntimeException {
    public InvalidTransitionException(String message) {
        super(message);
    }
}
