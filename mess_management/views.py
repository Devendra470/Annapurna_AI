# mess_management/views.py

from django.shortcuts import render
from django.http import JsonResponse
from django.contrib.auth import authenticate, login, logout
from django.views.decorators.csrf import csrf_exempt
from django.utils import timezone
from .models import *
import json
import random # For simulating AI data

# Main view to render the single-page application
def index(request):
    return render(request, 'index.html')

# API view for user login
@csrf_exempt
def login_view(request):
    if request.method == 'POST':
        data = json.loads(request.body)
        email_input = data.get('username') # The key from JS is 'username', but it holds the email
        password = data.get('password')
        user_type = data.get('userType')

        # --- START OF CHANGES ---

        try:
            # Find the user by their email address first.
            # Note: This assumes email addresses are unique for each user.
            user_obj = User.objects.get(email=email_input)
        except User.DoesNotExist:
            # If no user has this email, authentication fails.
            return JsonResponse({'success': False, 'message': 'Invalid credentials.'})

        # Now, use the real username of the found user to authenticate.
        # This is the secure way to check the password.
        user = authenticate(request, username=user_obj.username, password=password)

        # --- END OF CHANGES ---

        if user is not None:
            try:
                profile = UserProfile.objects.get(user=user)
                if profile.role == user_type:
                    login(request, user)
                    return JsonResponse({'success': True, 'role': profile.role})
                else:
                    return JsonResponse({'success': False, 'message': 'Incorrect user role.'})
            except UserProfile.DoesNotExist:
                return JsonResponse({'success': False, 'message': 'User profile not found.'})
        else:
            # This message will now appear if the password is wrong for the found email.
            return JsonResponse({'success': False, 'message': 'Invalid credentials.'})

    return JsonResponse({'success': False, 'message': 'Invalid request method.'})
# API view for user logout
def logout_view(request):
    logout(request)
    return JsonResponse({'success': True})

# API to get data for the student dashboard
# mess_management/views.py

def student_dashboard_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'student':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    today = timezone.now().date()
    student_profile = request.user.userprofile
    data = {} # Create an empty dictionary for our data

    try:
        today_menu = DailyMenu.objects.get(date=today)

        # Get or create attendance records for today
        breakfast_att, _ = MealAttendance.objects.get_or_create(student=student_profile, menu=today_menu, meal_type='breakfast')
        lunch_att, _ = MealAttendance.objects.get_or_create(student=student_profile, menu=today_menu, meal_type='lunch')
        dinner_att, _ = MealAttendance.objects.get_or_create(student=student_profile, menu=today_menu, meal_type='dinner')

        data['todayMenu'] = {
            'date': today_menu.date.strftime('%A, %b %d, %Y'),
            'breakfast': {
                'id': today_menu.breakfast.id if today_menu.breakfast else None, # Add ID
                'name': today_menu.breakfast.name if today_menu.breakfast else 'Not Set',
                'status': breakfast_att.status
            },
            'lunch': {
                'id': today_menu.lunch.id if today_menu.lunch else None, # Add ID
                'name': today_menu.lunch.name if today_menu.lunch else 'Not Set',
                'status': lunch_att.status
            },
            'dinner': {
                'id': today_menu.dinner.id if today_menu.dinner else None, # Add ID
                'name': today_menu.dinner.name if today_menu.dinner else 'Not Set',
                'status': dinner_att.status
            }
        }
    except DailyMenu.DoesNotExist:
        # If no menu is found, create a default "Not Set" message
        data['todayMenu'] = {
            'date': today.strftime('%A, %b %d, %Y'),
            'breakfast': {'name': 'Menu not set for today', 'status': 'skipped'},
            'lunch': {'name': 'Menu not set for today', 'status': 'skipped'},
            'dinner': {'name': 'Menu not set for today', 'status': 'skipped'},
        }

    # This part will now run regardless of whether a menu was found
    data['studentName'] = request.user.first_name or request.user.username
    data['rewards'] = {
        'points': student_profile.feedback_points,
        'streak': random.randint(5, 15) # Placeholder for streak logic
    }

    return JsonResponse(data) # Return the data, which will always be successful

# API to toggle meal attendance status
@csrf_exempt
def toggle_meal_status_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'student':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    if request.method == 'POST':
        data = json.loads(request.body)
        meal_type = data.get('mealType')
        today = timezone.now().date()

        try:
            today_menu = DailyMenu.objects.get(date=today)
            attendance = MealAttendance.objects.get(student=request.user.userprofile, menu=today_menu, meal_type=meal_type)

            if attendance.status == 'attending':
                attendance.status = 'skipped'
                new_status = 'skipped'
            else:
                attendance.status = 'attending'
                new_status = 'attending'
            attendance.save()

            return JsonResponse({'success': True, 'newStatus': new_status})
        except (DailyMenu.DoesNotExist, MealAttendance.DoesNotExist):
            return JsonResponse({'success': False, 'message': 'Could not update status.'})
    return JsonResponse({'success': False, 'message': 'Invalid request method.'})


# API to get data for the manager dashboard
# mess_management/views.py

def manager_dashboard_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    today = timezone.now().date()
    total_students = UserProfile.objects.filter(role='student').count()

    # Safely get today's headcount
    try:
        today_menu = DailyMenu.objects.get(date=today)
        lunch_headcount = MealAttendance.objects.filter(menu=today_menu, meal_type='lunch', status='attending').count()
    except DailyMenu.DoesNotExist:
        lunch_headcount = 0 # Default to 0 if no menu is set

    # --- START OF CHANGES ---
    # Safely calculate historical headcount for the chart
    chart_labels = []
    actual_headcount_data = []
    for i in range(6, -1, -1):
        day = today - timezone.timedelta(days=i)
        chart_labels.append(day.strftime('%b %d'))
        try:
            menu_for_day = DailyMenu.objects.get(date=day)
            headcount = MealAttendance.objects.filter(menu=menu_for_day, meal_type='lunch', status='attending').count()
            actual_headcount_data.append(headcount)
        except DailyMenu.DoesNotExist:
            actual_headcount_data.append(0) # Append 0 if no menu was set for that day

    ai_forecast_data = [total_students * (random.uniform(0.8, 0.95)) for _ in range(7)]
    # --- END OF CHANGES ---

    projected_savings = random.randint(40000, 50000)
    waste_reduction = random.randint(15, 25)
    low_stock_items = InventoryItem.objects.filter(quantity__lte=models.F('low_stock_threshold'))

    data = {
        'headcount': {'current': lunch_headcount, 'total': total_students},
        'projectedSavings': f"₹{projected_savings:,}",
        'wasteReduction': f"{waste_reduction}%",
        'inventoryAlerts': [f"Low Stock: {item.name} ({item.quantity} {item.unit} remaining)" for item in low_stock_items],
        'headcountChart': {
            'labels': chart_labels,
            'aiForecast': [int(x) for x in ai_forecast_data],
            'actual': actual_headcount_data,
        }
    }
    return JsonResponse(data)
@csrf_exempt
def redeem_reward_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'student':
        return JsonResponse({'error': 'Not authorized'}, status=403)
    
    if request.method == 'POST':
        data = json.loads(request.body)
        points_cost = data.get('pointsCost', 0)
        
        student_profile = request.user.userprofile
        
        if student_profile.feedback_points >= points_cost:
            student_profile.feedback_points -= points_cost
            student_profile.save()
            
            # In a real app, you would also create a record of the redeemed reward.
            
            return JsonResponse({
                'success': True, 
                'newPoints': student_profile.feedback_points,
                'message': 'Reward redeemed successfully!'
            })
        else:
            return JsonResponse({
                'success': False, 
                'message': "You don't have enough points."
            })
            
    return JsonResponse({'success': False, 'message': 'Invalid request method.'})
# Add this at the end of mess_management/views.py

from django.http import JsonResponse
from .models import DailyMenu
import calendar

def monthly_menu_api(request):
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Not authorized'}, status=403)
    
    # Get month and year from request, default to current month/year
    try:
        year = int(request.GET.get('year', 2025))
        month = int(request.GET.get('month', 9))
    except (ValueError, TypeError):
        return JsonResponse({'error': 'Invalid year or month format'}, status=400)

    # Fetch all menus for the given month and year
    menus = DailyMenu.objects.filter(date__year=year, date__month=month)
    
    # Format the data for easy use on the frontend
    menu_data = {}
    for menu in menus:
        day = menu.date.day
        menu_data[day] = {
            'breakfast': menu.breakfast.name if menu.breakfast else 'Not Set',
            'lunch': menu.lunch.name if menu.lunch else 'Not Set',
           'dinner': menu.dinner.name if menu.dinner else 'Not Set',
        }
        
    # Get the calendar structure for the month
    month_calendar = calendar.monthcalendar(year, month)

    return JsonResponse({
        'year': year,
        'month': month,
        'menuData': menu_data,
        'monthCalendar': month_calendar, # Provides weeks as lists of days [0, 0, 1, 2, 3, 4, 5]
    })
# Add this at the end of mess_management/views.py

from django.utils import timezone
from .models import DailyMenu, MealAttendance

# mess_management/views.py
from django.db.models import Avg

def prep_sheet_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    today = timezone.now().date()
    prep_data = []

    try:
        today_menu = DailyMenu.objects.get(date=today)
    except DailyMenu.DoesNotExist:
        return JsonResponse({'prep_data': [], 'message': 'Menu for today is not set.'})

    # --- AI Calculation Logic ---
    
    # LUNCH
    lunch_headcount = MealAttendance.objects.filter(menu=today_menu, meal_type='lunch', status='attending').count()
    if today_menu.lunch:
        # Get the average rating for the lunch item
        lunch_item_stats = MenuItem.objects.filter(id=today_menu.lunch.id).aggregate(avg_rating=Avg('feedback__rating'))
        avg_lunch_rating = lunch_item_stats.get('avg_rating') or 3.0 # Default to 3.0 if no ratings

        # Create an adjustment factor based on rating (e.g., 4 stars = 1.1x, 2 stars = 0.8x)
        # This is a simple AI model: higher rating means people eat more.
        adjustment_factor = 1.0 + ((avg_lunch_rating - 3.0) / 10.0) # e.g., 4 stars -> 1.1, 5 stars -> 1.2

        # Apply the factor to the base recipe amounts
        base_paneer = 0.080 # 80g
        ai_paneer = base_paneer * adjustment_factor

        prep_data.append({
            'menuItem': today_menu.lunch.name,
            'meal': 'Lunch',
            'headcount': lunch_headcount,
            'aiQuantity': f"{lunch_headcount * 0.2 * adjustment_factor:.1f} kg",
            'rawMaterials': [
                f"Paneer: {lunch_headcount * ai_paneer:.1f} kg (AI Adjusted)",
                f"Tomato Puree: {lunch_headcount * 0.05 * adjustment_factor:.1f} L",
                f"Onions: {lunch_headcount * 0.04 * adjustment_factor:.1f} kg",
            ],
            'reason': f"Adjusted by {adjustment_factor:.2f}x based on an average rating of {avg_lunch_rating:.1f} stars."
        })
    
    # You can add similar logic for DINNER here

    return JsonResponse({'prep_data': prep_data, 'date': today.strftime('%b %d, %Y')})

# Add this at the end of mess_management/views.py

from .models import InventoryItem

def inventory_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    inventory_items = InventoryItem.objects.all().order_by('name')
    
    data = []
    for item in inventory_items:
        # Determine the stock status based on the threshold
        if item.quantity <= 0:
            status = 'Out of Stock'
            status_class = 'danger'
        elif item.quantity <= item.low_stock_threshold:
            status = 'Low Stock'
            status_class = 'warning'
        else:
            status = 'In Stock'
            status_class = 'success'
            
        data.append({
            'id': item.id,
            'name': item.name,
            'quantity': f"{item.quantity} {item.unit}",
            'threshold': f"{item.low_stock_threshold} {item.unit}",
            'spoilage_date': item.spoilage_date.strftime('%b %d, %Y') if item.spoilage_date else 'N/A',
            'status': status,
            'status_class': status_class
        })
        
    return JsonResponse({'inventory_data': data})
# Add this at the end of mess_management/views.py

from django.db.models import Avg, Count
from .models import Feedback, MenuItem

def feedback_analysis_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    # Aggregate feedback to get average ratings and feedback count per dish
    top_dishes = MenuItem.objects.annotate(
        avg_rating=Avg('feedback__rating'),
        feedback_count=Count('feedback')
    ).filter(feedback_count__gt=0).order_by('-avg_rating')[:5] # Get top 5 rated dishes

    worst_dishes = MenuItem.objects.annotate(
        avg_rating=Avg('feedback__rating'),
        feedback_count=Count('feedback')
    ).filter(feedback_count__gt=0).order_by('avg_rating')[:5] # Get worst 5 rated dishes

    # Format data for Chart.js
    top_dishes_data = {
        'labels': [item.name for item in top_dishes],
        'data': [round(item.avg_rating, 2) for item in top_dishes]
    }
    
    worst_dishes_data = {
        'labels': [item.name for item in worst_dishes],
        'data': [round(item.avg_rating, 2) for item in worst_dishes]
    }
    
    # Get all recent feedback comments
    recent_feedback = Feedback.objects.all().order_by('-created_at')[:10]
    recent_comments = [
        {
            'item': feedback.menu_item.name,
            'rating': feedback.rating,
            'comment': feedback.comment or "No comment left.",
            'tags': feedback.tags,
            'timestamp': feedback.created_at.strftime('%b %d, %I:%M %p')
        } for feedback in recent_feedback
    ]

    return JsonResponse({
        'top_dishes': top_dishes_data,
        'worst_dishes': worst_dishes_data,
        'recent_comments': recent_comments
    })
# Add this at the end of mess_management/views.py

import datetime

def reports_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    # --- Data Simulation Logic ---
    # In a real app, you would query your database for historical savings and waste data.
    
    # Simulate current month's savings (e.g., September 2025)
    this_month_savings = 45300
    
    # Simulate previous month's savings (e.g., August 2025)
    previous_month_savings = 38200
    
    # Calculate the percentage improvement
    if previous_month_savings > 0:
        improvement_percentage = ((this_month_savings - previous_month_savings) / previous_month_savings) * 100
    else:
        improvement_percentage = 100.0

    # Simulate waste data
    waste_this_month = 18.2  # As a percentage
    waste_previous_month = 22.5 # As a percentage

    report_data = {
        'savings': {
            'current_month': f"₹{this_month_savings:,}",
            'previous_month': f"₹{previous_month_savings:,}",
            'improvement': f"+{improvement_percentage:.1f}%"
        },
        'waste': {
            'current_month': f"{waste_this_month:.1f}%",
            'previous_month': f"{waste_previous_month:.1f}%",
            'reduction': f"{(waste_previous_month - waste_this_month):.1f}% reduction"
        }
    }

    return JsonResponse(report_data)
# Add this at the end of mess_management/views.py

def student_profile_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'student':
        return JsonResponse({'error': 'Not authorized'}, status=4.03)

    user = request.user
    profile = user.userprofile

    profile_data = {
        'name': f"{user.first_name} {user.last_name}".strip(),
        'email': user.email,
        'student_id': profile.student_id or 'Not Set'
    }
    
    return JsonResponse(profile_data)
@csrf_exempt
def submit_feedback_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'student':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    if request.method == 'POST':
        data = json.loads(request.body)

        try:
            menu_item_id = data.get('meal_id')
            menu_item = MenuItem.objects.get(id=menu_item_id)
            student_profile = request.user.userprofile

            # --- START OF CHANGES ---
            # Try to get the feedback object. If it doesn't exist, create it.
            feedback, created = Feedback.objects.get_or_create(
                student=student_profile,
                menu_item=menu_item,
                defaults={ # These values are only used if a new object is created
                    'rating': data.get('rating'),
                    'comment': data.get('comment'),
                    'tags': ','.join(data.get('tags', []))
                }
            )

            # If the feedback was NOT created, it means it already existed.
            if not created:
                return JsonResponse({'success': False, 'message': 'You have already submitted feedback for this item.'})
            # --- END OF CHANGES ---

            # If we are here, feedback was created successfully. Award points.
            student_profile.feedback_points += 10
            student_profile.save()

            return JsonResponse({'success': True, 'newPoints': student_profile.feedback_points})

        except MenuItem.DoesNotExist:
            return JsonResponse({'success': False, 'message': 'Menu item not found.'})
        except Exception as e:
            return JsonResponse({'success': False, 'message': str(e)})

    return JsonResponse({'success': False, 'message': 'Invalid request method.'})
# Add this at the end of mess_management/views.py

@csrf_exempt
def add_inventory_item_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)
    
    if request.method == 'POST':
        data = json.loads(request.body)
        try:
            # Create the new inventory item
            InventoryItem.objects.create(
                name=data.get('name'),
                quantity=data.get('quantity'),
                unit=data.get('unit'),
                low_stock_threshold=data.get('threshold')
            )
            return JsonResponse({'success': True, 'message': 'Item added successfully.'})
        except Exception as e:
            return JsonResponse({'success': False, 'message': str(e)})
            
    return JsonResponse({'success': False, 'message': 'Invalid request method.'})
# Add these at the end of mess_management/views.py

def get_inventory_item_api(request, item_id):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)
    
    try:
        item = InventoryItem.objects.get(id=item_id)
        data = {
            'id': item.id,
            'name': item.name,
            'quantity': item.quantity,
            'unit': item.unit,
            'threshold': item.low_stock_threshold
        }
        return JsonResponse(data)
    except InventoryItem.DoesNotExist:
        return JsonResponse({'error': 'Item not found'}, status=404)

@csrf_exempt
def update_inventory_item_api(request, item_id):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    if request.method == 'POST':
        try:
            item = InventoryItem.objects.get(id=item_id)
            data = json.loads(request.body)
            
            item.name = data.get('name', item.name)
            item.quantity = data.get('quantity', item.quantity)
            item.unit = data.get('unit', item.unit)
            item.low_stock_threshold = data.get('threshold', item.low_stock_threshold)
            item.save()

            return JsonResponse({'success': True, 'message': 'Item updated successfully.'})
        except InventoryItem.DoesNotExist:
            return JsonResponse({'success': False, 'message': 'Item not found.'})
        except Exception as e:
            return JsonResponse({'success': False, 'message': str(e)})

    return JsonResponse({'success': False, 'message': 'Invalid request method.'})
# Add this at the end of mess_management/views.py

from django.db.models import Avg, Count

def menu_designer_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)

    ai_suggestions = {}

    # Find the top-rated item for each meal type
    for meal_type in ['breakfast', 'lunch', 'dinner']:
        top_item = MenuItem.objects.filter(meal_type=meal_type).annotate(
            avg_rating=Avg('feedback__rating'),
            feedback_count=Count('feedback')
        ).filter(feedback_count__gt=0).order_by('-avg_rating').first()

        if top_item:
            ai_suggestions[meal_type] = {
                'name': top_item.name,
                'reason': f"Highest rated {meal_type.title()} with an average of {top_item.avg_rating:.1f} stars."
            }
        else:
            ai_suggestions[meal_type] = {
                'name': f"Default {meal_type.title()}",
                'reason': "Not enough feedback data available."
            }
    
    return JsonResponse({'ai_suggestions': ai_suggestions})
# Add this at the end of mess_management/views.py

def manager_profile_api(request):
    if not request.user.is_authenticated or request.user.userprofile.role != 'manager':
        return JsonResponse({'error': 'Not authorized'}, status=403)
    
    user = request.user
    return JsonResponse({
        'name': f"{user.first_name} {user.last_name}".strip()
    })