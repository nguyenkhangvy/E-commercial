package com.unigear.backend.service;

import com.unigear.backend.dao.RoleDao;
import com.unigear.backend.dao.UserDao;
import com.unigear.backend.dto.request.LoginRequest;
import com.unigear.backend.dto.request.RegisterRequest;
import com.unigear.backend.dto.response.UserResponse;
import com.unigear.backend.model.Role;
import com.unigear.backend.model.User;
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
            throw new IllegalArgumentException("Email already exists");
        }

        Role customer = roleDao.findByCode("CUSTOMER");
        if (customer == null) {
            throw new IllegalArgumentException("Role CUSTOMER not found");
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
            throw new IllegalArgumentException("Email not found");
        }
        if(!encoder.matches(req.getPassword(), u.getPassword())){
            throw new IllegalArgumentException("Password is incorrect");
        }
        if(u.getStatus().equals("DISABLED")){
            throw new IllegalArgumentException("User is disabled");
        }

        Role role = roleDao.findById(u.getRoleId());
        return toResponse(u, role.getCode());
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
