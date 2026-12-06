package com.unigear.backend.service;

import com.unigear.backend.dao.CategoryDao;
import com.unigear.backend.dto.response.CategoryResponse;
import com.unigear.backend.exception.AppException;
import com.unigear.backend.model.Category;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class CategoryService {
    private final CategoryDao categoryDao;
    public CategoryService(CategoryDao categoryDao){
        this.categoryDao = categoryDao;
    }

    public List<CategoryResponse> getAll(){
        return toListResponse(categoryDao.findAll());
    }

    public CategoryResponse getById(Long id){
        Category category = categoryDao.findById(id);
        if(category == null){
            throw new AppException(HttpStatus.NOT_FOUND, "Category not found");
        }
        return toResponse(categoryDao.findById(id));
    }

    public CategoryResponse toResponse(Category c){
        CategoryResponse r = new CategoryResponse();
        r.setCategoryId(c.getCategoryId());
        r.setCategoryName(c.getName());
        return r;
    }

    public List<CategoryResponse> toListResponse(List<Category> listCategories){
        List<CategoryResponse> responseList = new ArrayList<>();
        for(Category category : listCategories){
            responseList.add(toResponse(category));
        }
        return responseList;
    }
}
