package com.unigear.backend.config;

import com.unigear.backend.dao.UserDao;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.User;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Runs before every /api request of a logged-in user. If an admin has locked the account
 * (or deleted it) while the user was logged in, the session is ended immediately instead of
 * staying valid until it times out.
 */
@Component
public class AccountStatusInterceptor implements HandlerInterceptor {
    private final UserDao userDao;

    public AccountStatusInterceptor(UserDao userDao) {
        this.userDao = userDao;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        HttpSession session = request.getSession(false);            // do not create a session for visitors
        if (session == null || session.getAttribute(AuthHelper.SESSION_USER_ID) == null) {
            return true;
        }
        User user = userDao.findById((Long) session.getAttribute(AuthHelper.SESSION_USER_ID));
        if (user == null || "DISABLED".equals(user.getStatus())) {
            session.invalidate();                                    // logged out right now
            throw new AppException(HttpStatus.FORBIDDEN, "User is disabled");
        }
        return true;
    }
}
