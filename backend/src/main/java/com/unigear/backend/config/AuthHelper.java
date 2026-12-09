package com.unigear.backend.config;

import com.unigear.backend.exception.AppException;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;

public class AuthHelper {
    // Keys used to store data in the session
    public static final String SESSION_USER_ID = "userId";
    public static final String SESSION_ROLE = "roleCode";

    // Only static methods, no need to create objects
    private AuthHelper() {
    }

    // Returns the logged-in user's id, or throws 401 if not logged in
    public static Long requireUserId(HttpSession session) {
        Object userId = session.getAttribute(SESSION_USER_ID);
        if (userId == null) {
            throw new AppException(HttpStatus.UNAUTHORIZED, "Please log in first");
        }
        return (Long) userId;
    }


    // Same as requireUserId, but also checks the role (CUSTOMER, SELLER, ADMIN)
    public static Long requireRole(HttpSession session, String roleCode) {
        Long userId = requireUserId(session);
        Object role = session.getAttribute(SESSION_ROLE);
        if (!roleCode.equals(role)) {
            throw new AppException(HttpStatus.FORBIDDEN, "You do not have permission");
        }
        return userId;
    }
}
