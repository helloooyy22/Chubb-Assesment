package com.example.claims.claims.domain;

/** A business rule is violated although the action is allowed in this state (HTTP 422). */
public class BusinessRuleException extends RuntimeException {
    public BusinessRuleException(String message) {
        super(message);
    }
}
