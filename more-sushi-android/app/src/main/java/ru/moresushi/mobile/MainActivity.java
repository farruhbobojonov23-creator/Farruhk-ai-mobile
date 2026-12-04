package ru.moresushi.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.graphics.Color;
import android.graphics.Typeface;
import android.animation.AnimatorSet;
import android.text.SpannableString;
import android.text.style.ForegroundColorSpan;
import android.graphics.drawable.GradientDrawable;
import android.animation.ObjectAnimator;
import android.view.animation.AccelerateDecelerateInterpolator;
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
    private Button retry;
    private ProgressBar progress;
    private AnimatorSet reveal;
    private ImageView brandMark;
    private View brandTitle;
    private boolean failed;
    private final Runnable timeout=()->{if(loading!=null && loading.getVisibility()==View.VISIBLE && !failed) showError();};
    private ValueCallback<Uri[]> chooser;
    private byte[] pendingFile;
    private boolean trusted(Uri uri) {
        return uri!=null && "https".equalsIgnoreCase(uri.getScheme()) &&
            HOST.equalsIgnoreCase(uri.getHost()) && (uri.getPort()==-1 || uri.getPort()==443);
    }
    private int dp(int n) { return Math.round(n*getResources().getDisplayMetrics().density); }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(211,237,249));
        getWindow().setNavigationBarColor(Color.rgb(180,219,239));
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        panel=new FrameLayout(this);
        panel.setBackgroundColor(Color.rgb(211,237,249));
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(211,237,249));
        panel.addView(web,new FrameLayout.LayoutParams(-1,-1));
        loading=new LinearLayout(this); loading.setOrientation(LinearLayout.VERTICAL);
        loading.setGravity(Gravity.CENTER);
        loading.setPadding(dp(28),dp(28),dp(28),dp(28));
        loading.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,new int[]{0xff082c48,0xff073b57,0xff0b5673}));
        brandMark=new ImageView(this); brandMark.setImageResource(R.drawable.mss_whale_mark);
        brandMark.setScaleType(ImageView.ScaleType.FIT_CENTER);
        brandMark.setContentDescription("Логотип Море Суши");
        loading.addView(brandMark,new LinearLayout.LayoutParams(dp(156),dp(156)));
        TextView title=new TextView(this);
        SpannableString brandName=new SpannableString("МОРЕ СУШИ");
        brandName.setSpan(new ForegroundColorSpan(0xffff7777),5,9,0);
        title.setText(brandName);title.setTextSize(30);title.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));title.setLetterSpacing(.13f);title.setTextColor(0xffeffcff);title.setGravity(Gravity.CENTER);
        brandTitle=title;
        LinearLayout.LayoutParams titleLp=new LinearLayout.LayoutParams(-1,-2);titleLp.topMargin=dp(0);loading.addView(title,titleLp);
        status=new TextView(this);status.setTextColor(0xffc5eaff);status.setTextSize(14);status.setGravity(Gravity.CENTER);status.setPadding(0,dp(12),0,dp(18));loading.addView(status);
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);progress.setIndeterminate(true);
        progress.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(0xff91eaff));
        loading.addView(progress,new LinearLayout.LayoutParams(dp(180),dp(6)));
        retry=new Button(this);retry.setText("Повторить");retry.setAllCaps(false);retry.setTextColor(0xff123b5c);retry.setTextSize(15);retry.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        retry.setBackground(glass(0xfff5fdff,0xffa2d6f0,18));retry.setOnClickListener(v->reload());
        LinearLayout.LayoutParams retryLp=new LinearLayout.LayoutParams(dp(190),dp(48));retryLp.topMargin=dp(12);loading.addView(retry,retryLp);
        panel.addView(loading,new FrameLayout.LayoutParams(-1,-1));
        setContentView(panel);
        beginLoading();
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
                if(trusted(Uri.parse(url)) && !failed){finishLoading();installSettings(); CookieManager.getInstance().flush();}
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame()) showError();
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse error){
                if(req.isForMainFrame() && error.getStatusCode()>=400) showError();
            }
            @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,android.net.http.SslError error){
                handler.cancel(); if(error.getUrl().equals(v.getUrl()) || HOME.equals(error.getUrl())) showError();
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
                    if("update".equals(j.optString("type"))) { confirmUpdate(); }
                    else if("print".equals(j.optString("type"))) {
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
        web.loadUrl(HOME);
    }
    private GradientDrawable glass(int top,int bottom,int radius){
        GradientDrawable g=new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,new int[]{top,bottom});
        g.setCornerRadius(dp(radius));g.setStroke(dp(1),0xffe2f8ff);return g;
    }
    private void installSettings(){web.evaluateJavascript("(()=>{const d=document.getElementById('settingsDialog32');if(!d||document.getElementById('mssNativeUpdate11'))return;const b=document.createElement('button');b.id='mssNativeUpdate11';b.type='button';b.className='primary';b.textContent='↻ Обновить приложение';b.style.cssText='width:100%;margin:10px 0 4px;min-height:44px;border-radius:14px;background:linear-gradient(125deg,#0ab9e8,#075299);color:white;border:1px solid #d7f5ff;font-weight:700';b.onclick=()=>{if(window.MoreSushiNative){window.MoreSushiNative.postMessage(JSON.stringify({type:'update'}))}else if(confirm('Сохраните изменения перед обновлением. Продолжить?'))location.reload()};const row=d.querySelector('.row');if(row)d.insertBefore(b,row);else d.append(b);})()",null);}
    private void confirmUpdate(){new AlertDialog.Builder(this).setTitle("Обновить приложение?")
        .setMessage("Сохраните незавершённые изменения. Авторизация и локальные данные не очищаются.")
        .setPositiveButton("Обновить",(d,w)->reload()).setNegativeButton("Отмена",null).show();}
    private void beginLoading(){failed=false;status.setText("Загрузка…");
        loading.setVisibility(View.VISIBLE);retry.setVisibility(View.GONE);progress.setVisibility(View.VISIBLE);
        getWindow().setStatusBarColor(0xff082c48);getWindow().setNavigationBarColor(0xff0b5673);getWindow().getDecorView().setSystemUiVisibility(0);
        loading.animate().cancel();loading.setAlpha(1f);
        if(reveal!=null)reveal.cancel();
        brandMark.setAlpha(0f);brandMark.setScaleX(.88f);brandMark.setScaleY(.88f);
        brandTitle.setAlpha(0f);brandTitle.setTranslationY(dp(10));
        reveal=new AnimatorSet();
        ObjectAnimator markAlpha=ObjectAnimator.ofFloat(brandMark,"alpha",0f,1f);
        ObjectAnimator sx=ObjectAnimator.ofFloat(brandMark,"scaleX",.88f,1f);
        ObjectAnimator sy=ObjectAnimator.ofFloat(brandMark,"scaleY",.88f,1f);
        ObjectAnimator titleAlpha=ObjectAnimator.ofFloat(brandTitle,"alpha",0f,1f);
        ObjectAnimator titleY=ObjectAnimator.ofFloat(brandTitle,"translationY",dp(10),0);
        titleAlpha.setStartDelay(120);titleY.setStartDelay(120);
        reveal.playTogether(markAlpha,sx,sy,titleAlpha,titleY);
        reveal.setDuration(580);reveal.setInterpolator(new AccelerateDecelerateInterpolator());reveal.start();
        panel.removeCallbacks(timeout);panel.postDelayed(timeout,35000);}
    private void finishLoading(){panel.removeCallbacks(timeout);if(reveal!=null)reveal.cancel();
        if(loading.getVisibility()==View.VISIBLE){
            loading.animate().alpha(0f).setDuration(220).withEndAction(()->{if(!failed){loading.setVisibility(View.GONE);loading.setAlpha(1f);getWindow().setStatusBarColor(0xffd3edf9);getWindow().setNavigationBarColor(0xffb4dbef);getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);}}).start();
        }
        web.getSettings().setCacheMode(WebSettings.LOAD_DEFAULT);}
    private void showError(){failed=true;panel.removeCallbacks(timeout);if(reveal!=null)reveal.cancel();loading.animate().cancel();loading.setAlpha(1f);brandMark.setAlpha(1f);brandMark.setScaleX(1f);brandMark.setScaleY(1f);brandTitle.setAlpha(1f);brandTitle.setTranslationY(0);progress.setVisibility(View.GONE);
        status.setText("Не удалось загрузить сайт. Проверьте интернет и повторите.");
        retry.setVisibility(View.VISIBLE);loading.setVisibility(View.VISIBLE);}
    private void reload(){web.stopLoading();beginLoading();web.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);web.loadUrl(HOME);}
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
    @Override protected void onDestroy(){if(chooser!=null)chooser.onReceiveValue(null);panel.removeCallbacks(timeout);if(reveal!=null)reveal.cancel();loading.animate().cancel();web.stopLoading();panel.removeView(web);web.destroy();super.onDestroy();}
}
