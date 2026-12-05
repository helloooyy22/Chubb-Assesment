package com.example.claims.claims.web;

import com.example.claims.claims.domain.AppUser;
import com.example.claims.claims.repository.UserRepository;
import com.example.claims.claims.security.TokenService;
import com.example.claims.claims.web.dto.LoginRequest;
import com.example.claims.claims.web.dto.LoginResponse;
import com.example.claims.claims.web.dto.UserInfo;
import jakarta.validation.Valid;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;

    AuthController(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokens) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
    }

    @PostMapping("/login")
    LoginResponse login(@Valid @RequestBody LoginRequest request) {
        AppUser user = users.findByEmailIgnoreCase(request.email().trim())
                .filter(u -> passwordEncoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));
        TokenService.IssuedToken token = tokens.issue(user);
        return new LoginResponse(token.token(), token.expiresAt(), UserInfo.from(user));
    }
}
