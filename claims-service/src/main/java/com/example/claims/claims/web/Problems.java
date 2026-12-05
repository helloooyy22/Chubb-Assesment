package com.example.claims.claims.web;

import java.net.URI;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

/** Builds RFC 7807 bodies in the shape of contract section 6. */
public final class Problems {

    private Problems() {
    }

    public static ProblemDetail of(HttpStatus status, String detail, String instance) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        complete(problem, instance);
        return problem;
    }

    /** Fills in the contract's always-present fields (type, title, instance) where Spring left them out. */
    public static void complete(ProblemDetail problem, String instance) {
        HttpStatus status = HttpStatus.valueOf(problem.getStatus());
        problem.setType(URI.create("urn:claims:problem:" + status.getReasonPhrase().toLowerCase(Locale.ROOT).replace(' ', '-')));
        problem.setTitle(status.getReasonPhrase());
        if (problem.getInstance() == null) {
            problem.setInstance(URI.create(instance));
        }
    }
}
