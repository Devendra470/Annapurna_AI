# mess_management/models.py

from django.db import models
from django.contrib.auth.models import User

class UserProfile(models.Model):
    ROLE_CHOICES = (
        ('student', 'Student'),
        ('manager', 'Manager'),
    )
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    role = models.CharField(max_length=10, choices=ROLE_CHOICES)
    student_id = models.CharField(max_length=20, blank=True, null=True, unique=True)
    feedback_points = models.IntegerField(default=0)

    def __str__(self):
        return self.user.username

class MenuItem(models.Model):
    MEAL_TYPE_CHOICES = (
        ('breakfast', 'Breakfast'),
        ('lunch', 'Lunch'),
        ('dinner', 'Dinner'),
    )
    name = models.CharField(max_length=100)
    meal_type = models.CharField(max_length=10, choices=MEAL_TYPE_CHOICES)

    def __str__(self):
        return f"{self.name} ({self.get_meal_type_display()})"

class DailyMenu(models.Model):
    date = models.DateField(unique=True)
    breakfast = models.ForeignKey(MenuItem, related_name='breakfast_menus', on_delete=models.SET_NULL, null=True, blank=True)
    lunch = models.ForeignKey(MenuItem, related_name='lunch_menus', on_delete=models.SET_NULL, null=True, blank=True)
    dinner = models.ForeignKey(MenuItem, related_name='dinner_menus', on_delete=models.SET_NULL, null=True, blank=True)

    def __str__(self):
        return self.date.strftime('%Y-%m-%d')

class MealAttendance(models.Model):
    STATUS_CHOICES = (
        ('attending', 'Attending'),
        ('skipped', 'Skipped'),
    )
    student = models.ForeignKey(UserProfile, on_delete=models.CASCADE)
    menu = models.ForeignKey(DailyMenu, on_delete=models.CASCADE)
    meal_type = models.CharField(max_length=10, choices=MenuItem.MEAL_TYPE_CHOICES)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='attending')

    class Meta:
        unique_together = ('student', 'menu', 'meal_type')

    def __str__(self):
        return f"{self.student.user.username} - {self.menu.date} - {self.meal_type} - {self.status}"

class Feedback(models.Model):
    student = models.ForeignKey(UserProfile, on_delete=models.CASCADE)
    menu_item = models.ForeignKey(MenuItem, on_delete=models.CASCADE)
    rating = models.IntegerField() # 1 to 5
    comment = models.TextField(blank=True, null=True)
    tags = models.CharField(max_length=200, blank=True, null=True) # e.g., "Loved it,Too Oily"
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Feedback for {self.menu_item.name} by {self.student.user.username}"

class InventoryItem(models.Model):
    name = models.CharField(max_length=100, unique=True)
    quantity = models.DecimalField(max_digits=10, decimal_places=2) # In kg, L, etc.
    unit = models.CharField(max_length=20) # 'kg', 'liters', 'units'
    low_stock_threshold = models.DecimalField(max_digits=10, decimal_places=2)
    spoilage_date = models.DateField(blank=True, null=True)

    def __str__(self):
        return f"{self.name} ({self.quantity} {self.unit})"