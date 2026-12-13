package com.somitymohin.app;

import android.content.Intent;
import android.os.Bundle;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;

public class QuickReplyDialogActivity extends AppCompatActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        String somityId = getIntent().getStringExtra("somity_id");
        String sender = getIntent().getStringExtra("sender");
        setTitle((sender == null ? "সমিতি চ্যাট" : sender) + " — দ্রুত উত্তর");

        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(40, 32, 40, 32);

        EditText et = new EditText(this);
        et.setHint("এখানে দ্রুত উত্তর লিখুন...");
        box.addView(et);

        Button btn = new Button(this);
        btn.setText("উত্তর পাঠান ও চ্যাট খুলুন");
        btn.setOnClickListener(v -> {
            String msg = et.getText() == null ? "" : et.getText().toString().trim();
            Intent open = new Intent(this, MainActivity.class);
            open.putExtra("somity_id", somityId);
            open.putExtra("tab", "chat");
            if (!msg.isEmpty()) {
                open.putExtra("quick_reply_text", msg);
            }
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            startActivity(open);
            Toast.makeText(this, msg.isEmpty() ? "চ্যাট খোলা হচ্ছে" : "উত্তর পাঠানো হচ্ছে...", Toast.LENGTH_SHORT).show();
            finish();
        });
        box.addView(btn);
        setContentView(box);
    }
}
