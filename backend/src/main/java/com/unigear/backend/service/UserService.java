package com.unigear.backend.service;

import com.unigear.backend.dao.RoleDao;
import com.unigear.backend.dao.UserDao;
import com.unigear.backend.dto.request.LoginRequest;
import com.unigear.backend.dto.request.RegisterRequest;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Role;
import com.unigear.backend.model.User;
import com.unigear.backend.dto.request.ChangePasswordRequest;
import com.unigear.backend.dto.request.PageQuery;
import com.unigear.backend.dto.request.UpdateProfileRequest;
import com.unigear.backend.dto.request.UserFilter;
import com.unigear.backend.dto.response.PageResult;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {
    private static final Set<String> ROLE_CODES = Set.of("ADMIN", "SELLER", "CUSTOMER");

    private final UserDao userDao;
    private final RoleDao roleDao;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public UserService(UserDao userDao, RoleDao roleDao) {
        this.userDao = userDao;
        this.roleDao = roleDao;
    }

    public UserResponse register(RegisterRequest req) {
        return register(req, "CUSTOMER");
    }

    // Create an account with a given role (CUSTOMER from the sign-up page; SELLER / CUSTOMER from the admin)
    public UserResponse register(RegisterRequest req, String roleCode) {
        if (userDao.findByEmail(req.getEmail()) != null) {
            throw new AppException (HttpStatus.CONFLICT, "Email already exists");
        }

        Role customer = roleDao.findByCode(roleCode);
        if (customer == null) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Unknown role " + roleCode);
        }

        //DTO -> entity
        User u = new User();
        u.setEmail(req.getEmail());
        u.setPassword(encoder.encode(req.getPassword()));
        u.setFullName(req.getFullName());
        u.setPhone(req.getPhone());
        u.setRoleId(customer.getRoleId());

        userDao.insert(u);

        //Nhận các cột auto_increment hay là các cột default db tự sinh
        User currSavedUser = userDao.findByEmail(req.getEmail());
        return toResponse(currSavedUser, customer.getCode());
    }

    public UserResponse login(LoginRequest req){
        User u = userDao.findByEmail(req.getEmail());
        if(u == null){
            throw new AppException(HttpStatus.UNAUTHORIZED, "Email or Password is incorrect");
        }
        if(!encoder.matches(req.getPassword(), u.getPassword())){
            throw new AppException(HttpStatus.UNAUTHORIZED,"Email or Password is incorrect");
        }
        if("DISABLED".equals(u.getStatus())){
            throw new AppException(HttpStatus.FORBIDDEN,"User is disabled");
        }

        Role role = roleDao.findById(u.getRoleId());
        if (role == null) {
            throw new AppException(HttpStatus.INTERNAL_SERVER_ERROR, "Role not found");
        }
        return toResponse(u, role.getCode());
    }

    public UserResponse getById(Long userId){
        User user = userDao.findById(userId);
        if(user == null){
            throw new AppException(HttpStatus.NOT_FOUND, "User not found");
        }
        if("DISABLED".equals(user.getStatus())){
            throw new AppException(HttpStatus.FORBIDDEN, "User is disabled");
        }

        Role role = roleDao.findById(user.getRoleId());
        if(role == null){
            throw new AppException(HttpStatus.INTERNAL_SERVER_ERROR, "Role not found");
        }
        return toResponse(user, role.getCode());
    }

    //Entity -> DTO
    private UserResponse toResponse(User user, String roleCode) {
        UserResponse res = new UserResponse();
        res.setUserId(user.getUserId());
        res.setEmail(user.getEmail());
        res.setFullName(user.getFullName());
        res.setPhone(user.getPhone());
        res.setRoleCode(roleCode);
        res.setStatus(user.getStatus());
        res.setBalance(user.getBalance());
        return res;
    }

    // ---------- Admin ----------

    // Admin user list: 5 filters (q, role, status, minBalance, maxBalance), sort and paging
    public PageResult<UserResponse> adminSearch(UserFilter f, Integer page, Integer size, String sort) {
        PageQuery pageQuery = PageQuery.of(page, size, sort, UserDao.SORT_COLUMNS.keySet());
        f.setRole(upperOrNull(f.getRole()));
        f.setStatus(upperOrNull(f.getStatus()));
        if (f.getRole() != null && !ROLE_CODES.contains(f.getRole())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "role must be one of " + ROLE_CODES);
        }
        if (f.getStatus() != null && !"ACTIVE".equals(f.getStatus()) && !"DISABLED".equals(f.getStatus())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "status must be ACTIVE or DISABLED");
        }
        if ((f.getMinBalance() != null && f.getMinBalance().signum() < 0)
                || (f.getMaxBalance() != null && f.getMaxBalance().signum() < 0)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Balance must not be negative");
        }
        if (f.getMinBalance() != null && f.getMaxBalance() != null
                && f.getMinBalance().compareTo(f.getMaxBalance()) > 0) {
            throw new AppException(HttpStatus.BAD_REQUEST, "minBalance must not be greater than maxBalance");
        }

        Map<Integer, String> roleCodes = new HashMap<>();
        for (Role r : roleDao.findAll()) {
            roleCodes.put(r.getRoleId(), r.getCode());     // one query for roles, not one per user
        }
        List<UserResponse> items = new ArrayList<>();
        for (User u : userDao.searchPage(f, pageQuery)) {
            items.add(toResponse(u, roleCodes.get(u.getRoleId())));
        }
        return new PageResult<>(items, userDao.countSearch(f), pageQuery.getPage(), pageQuery.getSize());
    }

    private static String upperOrNull(String text) {
        return text == null || text.isBlank() ? null : text.trim().toUpperCase();
    }

    // Lock (DISABLED) or unlock (ACTIVE) a user; an admin cannot lock him/herself
    public UserResponse changeStatus(Long adminId, Long userId, String newStatus) {
        String target = newStatus.trim().toUpperCase();
        if (!"ACTIVE".equals(target) && !"DISABLED".equals(target)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Status must be ACTIVE or DISABLED");
        }
        if (adminId.equals(userId)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "You cannot change your own status");
        }
        User user = userDao.findById(userId);
        if (user == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "User not found");
        }
        userDao.updateStatus(userId, target);
        user.setStatus(target);
        return toResponse(user, roleDao.findById(user.getRoleId()).getCode());
    }

    // ---------- Profile of the logged-in user ----------

    public UserResponse updateProfile(Long userId, UpdateProfileRequest req) {
        getById(userId);                                    // 404 / 403 checks
        String phone = req.getPhone() == null || req.getPhone().isBlank() ? null : req.getPhone().trim();
        userDao.updateProfile(userId, req.getFullName().trim(), phone);
        return getById(userId);
    }

    public void changePassword(Long userId, ChangePasswordRequest req) {
        User user = userDao.findById(userId);
        if (user == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "User not found");
        }
        // BCrypt cannot be decrypted: matches() hashes the typed password with the stored salt and compares
        if (!encoder.matches(req.getOldPassword(), user.getPassword())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Old password is incorrect");
        }
        if (req.getOldPassword().equals(req.getNewPassword())) {
            throw new AppException(HttpStatus.BAD_REQUEST, "New password must be different from the old one");
        }
        userDao.updatePassword(userId, encoder.encode(req.getNewPassword()));
    }

    // Admin changes the role of an account. Rules that keep the data consistent:
    // not your own account; a SELLER who owns a shop stays SELLER (the shop needs an owner);
    // becoming SELLER goes through seller registration, which also creates the shop.
    public UserResponse changeRole(Long adminId, Long userId, String newRole, boolean ownsStore) {
        String target = newRole == null ? "" : newRole.trim().toUpperCase();
        if (!ROLE_CODES.contains(target)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "role must be one of " + ROLE_CODES);
        }
        if (adminId.equals(userId)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "You cannot change your own role");
        }
        User user = userDao.findById(userId);
        if (user == null) {
            throw new AppException(HttpStatus.NOT_FOUND, "User not found");
        }
        String current = roleDao.findById(user.getRoleId()).getCode();
        if (current.equals(target)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "The account already has role " + target);
        }
        if (ownsStore) {
            throw new AppException(HttpStatus.BAD_REQUEST, "This seller owns a shop; the role cannot change");
        }
        if ("SELLER".equals(target)) {
            throw new AppException(HttpStatus.BAD_REQUEST, "Create sellers with the seller registration (it also creates the shop)");
        }
        userDao.updateRole(userId, roleDao.findByCode(target).getRoleId());
        return toResponse(userDao.findById(userId), target);
    }
}
