package com.unigear.backend.service;

import com.unigear.backend.dao.RoleDao;
import com.unigear.backend.dao.UserDao;
import com.unigear.backend.dto.request.LoginRequest;
import com.unigear.backend.dto.request.RegisterRequest;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Role;
import com.unigear.backend.model.User;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class UserService {
    private final UserDao userDao;
    private final RoleDao roleDao;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public UserService(UserDao userDao, RoleDao roleDao) {
        this.userDao = userDao;
        this.roleDao = roleDao;
    }

    public UserResponse register(RegisterRequest req) {
        if (userDao.findByEmail(req.getEmail()) != null) {
            throw new AppException (HttpStatus.CONFLICT, "Email already exists");
        }

        Role customer = roleDao.findByCode("CUSTOMER");
        if (customer == null) {
            throw new AppException(HttpStatus.INTERNAL_SERVER_ERROR ,"Role CUSTOMER not found");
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
}
