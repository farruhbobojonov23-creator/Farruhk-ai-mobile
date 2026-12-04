package ru.moresushi.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.graphics.Color;
import android.print.PrintManager;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import android.util.Base64;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.OutputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST="moresushi.onrender.com", HOME="https://"+HOST+"/", ORIGIN="https://"+HOST;
    private static final int CHOOSE=101, SAVE=102;
    private static final int MAX_BYTES=20*1024*1024;
    private WebView web;
    private FrameLayout panel;
    private LinearLayout loading;
    private TextView status;
    private ValueCallback<Uri[]> chooser;
    private byte[] pendingFile;
    private boolean failed;
    private boolean trusted(Uri uri) {
        return uri!=null && "https".equalsIgnoreCase(uri.getScheme()) &&
            HOST.equalsIgnoreCase(uri.getHost()) && (uri.getPort()==-1 || uri.getPort()==443);
    }
    private int dp(int n) { return Math.round(n*getResources().getDisplayMetrics().density); }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(7,35,61));
        getWindow().setNavigationBarColor(Color.rgb(7,35,61));
        LinearLayout root=new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(7,35,61));
        LinearLayout tools=new LinearLayout(this);
        tools.setGravity(Gravity.END|Gravity.CENTER_VERTICAL);
        TextView title=new TextView(this);
        title.setText("Море Суши"); title.setTextSize(16); title.setTextColor(Color.WHITE);
        title.setPadding(dp(12),0,0,0);
        tools.addView(title,new LinearLayout.LayoutParams(0,dp(40),1));
        title.setGravity(Gravity.CENTER_VERTICAL);
        Button update=new Button(this); update.setText("Обновить"); update.setAllCaps(false);
        update.setOnClickListener(v -> new AlertDialog.Builder(this).setTitle("Обновить сайт?")
            .setMessage("Сохрани незавершённые изменения перед обновлением. Облачные данные и авторизация не очищаются.")
            .setPositiveButton("Обновить",(d,w)->reload()).setNegativeButton("Отмена",null).show());
        tools.addView(update,new LinearLayout.LayoutParams(-2,dp(40)));
        root.addView(tools,new LinearLayout.LayoutParams(-1,dp(40)));
        panel=new FrameLayout(this);
        web=new WebView(this);
        panel.addView(web,new FrameLayout.LayoutParams(-1,-1));
        loading=new LinearLayout(this); loading.setOrientation(LinearLayout.VERTICAL);
        loading.setGravity(Gravity.CENTER); loading.setBackgroundColor(Color.rgb(7,35,61));
        ImageView logo=new ImageView(this); logo.setImageResource(R.drawable.launcher);
        loading.addView(logo,new LinearLayout.LayoutParams(dp(144),dp(144)));
        status=new TextView(this); status.setTextColor(Color.WHITE); status.setText("Загрузка Море Суши…");
        status.setPadding(dp(16),dp(16),dp(16),dp(12)); status.setGravity(Gravity.CENTER);
        loading.addView(status);
        Button retry=new Button(this); retry.setText("Повторить"); retry.setOnClickListener(v->reload()); loading.addView(retry);
        panel.addView(loading,new FrameLayout.LayoutParams(-1,-1));
        root.addView(panel,new LinearLayout.LayoutParams(-1,0,1));
        setContentView(root);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSafeBrowsingEnabled(true); s.setCacheMode(WebSettings.LOAD_DEFAULT);
        WebView.setWebContentsDebuggingEnabled(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                if(!req.isForMainFrame()) return false;
                if(trusted(req.getUrl())) return false;
                if(req.hasGesture() && "https".equalsIgnoreCase(req.getUrl().getScheme()))
                    try { startActivity(new Intent(Intent.ACTION_VIEW,req.getUrl())); } catch(Exception ignored){}
                return true;
            }
            @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){
                failed=false;
                if(!trusted(Uri.parse(url))) v.stopLoading();
            }
            @Override public void onPageFinished(WebView v,String url){
                if(trusted(Uri.parse(url)) && !failed){loading.setVisibility(View.GONE); CookieManager.getInstance().flush();}
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame()) showError();
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse error){
                if(req.isForMainFrame() && error.getStatusCode()>=400) showError();
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,android.net.http.SslError error){
                handler.cancel(); showError();
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(!trusted(Uri.parse(web.getUrl()==null?"":web.getUrl()))) {cb.onReceiveValue(null);return true;}
                if(chooser!=null) chooser.onReceiveValue(null);
                chooser=cb;
                try { startActivityForResult(params.createIntent(),CHOOSE); }
                catch(Exception e){chooser.onReceiveValue(null);chooser=null;}
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest req){ req.deny(); }
        });
        if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) &&
           WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)){
            WebViewCompat.addWebMessageListener(web,"MoreSushiNative",Collections.singleton(ORIGIN),
              (v,msg,origin,main,reply)->{
                if(!main || !trusted(origin) || !trusted(Uri.parse(web.getUrl()==null?"":web.getUrl()))) return;
                try {
                    String raw=msg.getData(); if(raw==null || raw.length()>MAX_BYTES*2) return;
                    JSONObject j=new JSONObject(raw);
                    if("print".equals(j.optString("type"))) {
                        PrintManager pm=(PrintManager)getSystemService(PRINT_SERVICE);
                        if(pm!=null) pm.print("Море Суши — ТТК",web.createPrintDocumentAdapter("Море Суши — ТТК"),null);
                    } else if("download".equals(j.optString("type")) && pendingFile==null){
                        byte[] data=Base64.decode(j.getString("base64"),Base64.DEFAULT);
                        if(data.length>MAX_BYTES) throw new IllegalArgumentException("Размер файла");
                        pendingFile=data;
                        String name=j.optString("name","more-sushi-export").replaceAll("[^\\p{L}\\p{N}._ -]","_");
                        Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("application/octet-stream");
                        i.putExtra(Intent.EXTRA_TITLE,name);startActivityForResult(i,SAVE);
                    }
                }catch(Exception ex){pendingFile=null;Toast.makeText(this,"Не удалось выполнить действие",Toast.LENGTH_LONG).show();}
            });
            WebViewCompat.addDocumentStartJavaScript(web,
                "if(window.top===window){window.print=function(){MoreSushiNative.postMessage(JSON.stringify({type:'print'}))};"+
                "function save(a){if(!a||!a.download||!a.href.startsWith('blob:'))return false;"+
                "fetch(a.href).then(r=>r.blob()).then(b=>{if(b.size>20971520){alert('Файл больше 20 МБ');return;}"+
                "let f=new FileReader();f.onload=()=>MoreSushiNative.postMessage(JSON.stringify({type:'download',name:a.download,base64:f.result.split(',')[1]}));f.readAsDataURL(b);}).catch(()=>alert('Не удалось сохранить файл'));return true;}"+
                "const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(!save(this))click.call(this)};"+
                "document.addEventListener('click',e=>{let a=e.target.closest&&e.target.closest('a[download]');if(save(a))e.preventDefault()},true);}",
                Collections.singleton(ORIGIN));
        }
        if(state==null || web.restoreState(state)==null) web.loadUrl(HOME);
    }
    private void showError(){failed=true;status.setText("Не удалось загрузить основной сайт. Проверь интернет и повтори.");loading.setVisibility(View.VISIBLE);}
    private void reload(){status.setText("Загрузка Море Суши…");loading.setVisibility(View.VISIBLE);failed=false;
        web.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT); web.loadUrl(HOME);}
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==CHOOSE && chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}
        if(code==SAVE){
            byte[] bytes=pendingFile;pendingFile=null;
            if(result==RESULT_OK && data!=null && data.getData()!=null && bytes!=null){
                try(OutputStream out=getContentResolver().openOutputStream(data.getData())){if(out==null)throw new Exception();out.write(bytes);}
                catch(Exception e){Toast.makeText(this,"Ошибка сохранения файла",Toast.LENGTH_LONG).show();}
            }
        }
    }
    @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
    @Override protected void onSaveInstanceState(Bundle out){web.saveState(out);super.onSaveInstanceState(out);}
    @Override protected void onPause(){CookieManager.getInstance().flush();super.onPause();}
    @Override protected void onDestroy(){if(chooser!=null)chooser.onReceiveValue(null);web.stopLoading();panel.removeView(web);web.destroy();super.onDestroy();}
}
