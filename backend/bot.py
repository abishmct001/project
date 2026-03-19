import telebot
from telebot import apihelper
from database import SessionLocal
import models
import time
from apscheduler.schedulers.background import BackgroundScheduler # Puthu import

# Network Timeout Settings
apihelper.CONNECT_TIMEOUT = 15
apihelper.READ_TIMEOUT = 60

# Ingey unga TOKEN matrum CHAT_ID podunga
TOKEN = "8513873139:AAHeIfRi5XClZvXBRfY6PfIrRog3RMiRal4"
CHAT_ID = "884592575" 

bot = telebot.TeleBot(TOKEN)

def get_db():
    db = SessionLocal()
    try:
        return db
    finally:
        db.close()

# --- Automatic Daily Reminder Function ---
def send_daily_reminder():
    db = get_db()
    try:
        pending_tasks = db.query(models.Task).filter(models.Task.status != "Done").all()
        
        if not pending_tasks:
            bot.send_message(CHAT_ID, "காலை வணக்கம்! ☀️\n\n🎉 அருமை! இன்று உங்களுக்கு Pending டாஸ்க்குகள் எதுவும் இல்லை.", parse_mode="HTML")
            return
            
        text = "காலை வணக்கம்! ☀️\n\n⏳ <b>இன்றைய Pending டாஸ்க்குகள்:</b>\n\n"
        for t in pending_tasks:
            proj = db.query(models.Project).filter(models.Project.id == t.project_id).first()
            proj_name = proj.name if proj else "Unknown"
            text += f"🔹 <b>{t.title}</b> <i>(Project: {proj_name})</i>\n"
            
        bot.send_message(CHAT_ID, text, parse_mode="HTML")
        print(" Daily reminder sent successfully!")
    except Exception as e:
        print(f" Error sending reminder: {e}")

# --- Scheduler Setup ---
scheduler = BackgroundScheduler()
# Dhinamum kaalai 9:00 manikku run aaga set pannirukkom (hour=9, minute=0)
scheduler.add_job(send_daily_reminder, 'cron', hour=9, minute=0)
scheduler.start()

# --- Commands ---
@bot.message_handler(commands=['start', 'help'])
def send_welcome(message):
    welcome_text = "வணக்கம்! நான் உங்கள் Project Management Bot 🤖\n\n📁 /projects - அனைத்து ப்ராஜெக்ட்களையும் பார்க்க\n➕ /newproject [பெயர்] - புதிய ப்ராஜெக்ட் உருவாக்க\n📝 /newtask [Project_ID] [Task_Title] - புதிய டாஸ்க் சேர்க்க\n⏳ /pending - முடிக்கப்படாத டாஸ்க்குகளைப் பார்க்க"
    bot.reply_to(message, welcome_text, parse_mode="HTML")

@bot.message_handler(commands=['pending'])
def list_pending_tasks(message):
    db = get_db()
    pending_tasks = db.query(models.Task).filter(models.Task.status != "Done").all()
    if not pending_tasks:
        bot.reply_to(message, "🎉 அருமை! உங்களுக்கு Pending டாஸ்க்குகள் எதுவும் இல்லை.", parse_mode="HTML")
        return
    text = "⏳ <b>உங்களின் Pending டாஸ்க்குகள்:</b>\n\n"
    for t in pending_tasks:
        proj = db.query(models.Project).filter(models.Project.id == t.project_id).first()
        proj_name = proj.name if proj else "Unknown"
        text += f"🔹 <b>{t.title}</b> <i>(Project: {proj_name})</i>\n"
    bot.reply_to(message, text, parse_mode="HTML")

print("Telegram Bot & Daily Reminder ரெடி! மெசேஜ்களுக்காக காத்திருக்கிறது...")

while True:
    try:
        bot.infinity_polling(timeout=10, long_polling_timeout=5)
    except Exception as e:
        print(f"Network error: {e}. Retrying in 5 seconds...")
        time.sleep(5)