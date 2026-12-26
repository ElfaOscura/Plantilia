package app.plantilia;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlantiliaNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
