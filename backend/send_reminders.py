import requests
from sqlalchemy.orm import Session
from database import SessionLocal
import models
import schedule  
import time      

BOT_TOKEN = "8513873139:AAHeIfRi5XClZvXBRfY6PfIrRog3RMiRal4"
CHAT_ID = "884592575"

def send_telegram_message(message):
    url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage"
    payload = {
        "chat_id": CHAT_ID, 
        "text": message, 
        "parse_mode": "Markdown"
    }
    response = requests.post(url, json=payload)
    if response.status_code == 200:
        print(" Telegram reminder message sent successfully!")
    else:
        print(f"Error sending message: {response.text}")

def run_reminders():
    print("Checking database...")
    db: Session = SessionLocal()
    pending_tasks = db.query(models.Task).filter(models.Task.status == "To Do").all()
    
    if not pending_tasks:
        print("All tasks are completed! No reminder needed.")
        db.close()
        return

    message = " *Automated Reminder: Pending Tasks* \n\n"
    for task in pending_tasks:
        message += f" *{task.title}*\n"
    message += "\Please complete these tasks as soon as possible!"
    
    send_telegram_message(message)
    db.close()

if __name__ == "__main__":
    print(" Automation system ready! Script is running in the background...")
    print(" Set to send reminders every day at 09:00 AM.")
    
    
    schedule.every(1).minutes.do(run_reminders) 
    
    while True:
        schedule.run_pending()
        time.sleep(1)